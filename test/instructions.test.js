// Contract gate: the top-level AGENTS.md stays inside the instruction budget and
// its delegated pages stay reachable. These tests run under plain `npm test`, so
// a regression fails the suite and CI, not just a manual command.

import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import {
  INSTRUCTION_BUDGET_BYTES,
  INSTRUCTION_MAX_LINES,
  checkInstructions,
} from '../scripts/instructions.mjs';

const root = process.cwd();
const fixtures = [];
after(() => {
  for (const dir of fixtures) rmSync(dir, { recursive: true, force: true });
});

function fixture(files) {
  const dir = mkdtempSync(join(tmpdir(), 'dsh-instructions-'));
  fixtures.push(dir);
  for (const [name, content] of Object.entries(files)) {
    const path = join(dir, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content, 'utf8');
  }
  return dir;
}

const POINTERS = ['docs/FACTS.md', 'docs/CONSTRAINTS.md', 'docs/VERIFY.md', 'docs/INDEX.md'];

function contract({ extra = '', body = '正文。', toc = ['范围', '分页索引'] } = {}) {
  const entries = toc.map((title) => `- [${title}](#${title})`).join('\n');
  const sections = toc.map((title) => `## ${title}\n\n${body}\n`).join('\n');
  const links = POINTERS.map((pointer) => `- [${pointer}](${pointer})`).join('\n');
  return `# AGENTS.md\n\n## 目录\n\n${entries}\n\n${sections}${links}${extra}`;
}

function docsPages() {
  const index = POINTERS.map((pointer) => `- [${pointer.slice(5)}](${pointer.slice(5)})`).join('\n');
  return {
    'docs/INDEX.md': `# 文档索引\n\n## 目录\n\n- [仓库文档](#仓库文档)\n\n## 仓库文档\n\n${index}\n`,
    'docs/FACTS.md': '# 事实来源\n',
    'docs/CONSTRAINTS.md': '# 工程约束详解\n',
    'docs/VERIFY.md': '# 验证要求\n',
  };
}

test('the repository contract fits the instruction budget', () => {
  const { problems, warnings, stats } = checkInstructions(root);
  assert.deepEqual(problems, [], `contract gate failed:\n${problems.join('\n')}`);
  assert.ok(stats.contractBytes <= INSTRUCTION_BUDGET_BYTES, `AGENTS.md is ${stats.contractBytes} bytes`);
  assert.ok(stats.contractLines <= INSTRUCTION_MAX_LINES, `AGENTS.md is ${stats.contractLines} lines`);
  assert.ok(warnings.length === 0, `contract warnings: ${warnings.join('; ')}`);
});

test('the contract links every delegated page and the docs index registers each page', () => {
  const { stats } = checkInstructions(root);
  assert.ok(stats.linksChecked > 100, `only ${stats.linksChecked} links were checked`);
  assert.ok(stats.docsPages >= 4, `only ${stats.docsPages} docs pages were verified`);
});

test('an oversized contract fails the gate', () => {
  const dir = fixture({
    ...docsPages(),
    'AGENTS.md': contract({ extra: `\n${'x'.repeat(INSTRUCTION_BUDGET_BYTES)}\n` }),
  });
  const { problems } = checkInstructions(dir);
  assert.ok(
    problems.some((problem) => problem.includes('over the') && problem.includes('budget')),
    problems.join('\n'),
  );
});

test('the line budget is 200 lines, and the 201st fails the gate', () => {
  assert.equal(INSTRUCTION_MAX_LINES, 200);
  const padded = (total) => {
    const base = contract();
    const missing = total - base.split('\n').length;
    return `${base}\n${Array.from({ length: missing }, (_, index) => `填充行 ${index}`).join('\n')}`;
  };
  const atLimit = checkInstructions(fixture({ ...docsPages(), 'AGENTS.md': padded(INSTRUCTION_MAX_LINES) }));
  assert.deepEqual(atLimit.problems, [], atLimit.problems.join('\n'));
  const overLimit = checkInstructions(fixture({ ...docsPages(), 'AGENTS.md': padded(INSTRUCTION_MAX_LINES + 1) }));
  assert.ok(
    overLimit.problems.some((problem) => problem.includes('over the 200-line budget')),
    overLimit.problems.join('\n'),
  );
});

test('a dead link or a dead anchor fails the gate', () => {
  const dir = fixture({
    ...docsPages(),
    'AGENTS.md': contract({
      extra: '\n- [missing page](docs/NOPE.md)\n- [missing anchor](#nope)\n',
    }),
  });
  const { problems } = checkInstructions(dir);
  assert.ok(problems.some((problem) => problem.includes('missing path') && problem.includes('docs/NOPE.md')));
  assert.ok(problems.some((problem) => problem.includes('missing anchor') && problem.includes('#nope')));
});

test('the table of contents must match the sections', () => {
  const dir = fixture({
    ...docsPages(),
    'AGENTS.md': contract({ extra: '\n## 未登记的小节\n\n正文。\n' }),
  });
  const { problems } = checkInstructions(dir);
  assert.ok(problems.some((problem) => problem.includes('missing from the table of contents')));
});

test('an unregistered docs page fails the gate', () => {
  const dir = fixture({
    ...docsPages(),
    'docs/ORPHAN.md': '# 没有登记\n',
    'AGENTS.md': contract(),
  });
  const { problems } = checkInstructions(dir);
  assert.ok(problems.some((problem) => problem.includes('docs/INDEX.md does not register docs/ORPHAN.md')));
});

test('a duplicated CLAUDE.md copy fails the gate', () => {
  const dir = fixture({
    ...docsPages(),
    'AGENTS.md': contract(),
    'CLAUDE.md': '# different contract\n',
  });
  const { problems } = checkInstructions(dir);
  assert.ok(problems.some((problem) => problem.includes('CLAUDE.md duplicates AGENTS.md')));
});
