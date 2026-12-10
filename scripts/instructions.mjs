// Instruction-file contract gate.
//
// The repository contract (AGENTS.md) is injected into every agent session, so it
// has a hard byte budget: Codex stops reading project instructions at 32,768
// bytes by default, and DSH truncates each instruction chain at 65,536 bytes,
// keeping only the head of the file. Everything except the decision-level
// content lives in /docs pages, which agents read on demand.
//
// This module is the single source of truth for the checks. The CLI
// (check-instructions.mjs), `npm test` (test/instructions.test.js) and CI all run
// it, so a regression fails everywhere at once.

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

/** Hard byte budget for one instruction file (Codex `project_doc_max_bytes`). */
export const INSTRUCTION_BUDGET_BYTES = 32768;
/** Hard line budget: Claude Code targets under 200 lines and degrades past 400; the target is the gate. */
export const INSTRUCTION_MAX_LINES = 200;
/** Advisory thresholds: above these a file is legal but too dense. */
export const WARN_BYTES = 30000;
export const WARN_LINES = 160;

/** Pages the top-level contract must point at. */
export const REQUIRED_POINTERS = [
  'docs/FACTS.md',
  'docs/CONSTRAINTS.md',
  'docs/VERIFY.md',
  'docs/INDEX.md',
];

/** Directories that never carry contract files in this checkout. */
export const SKIP_DIRS = new Set(['node_modules', 'temp', '.git', 'output']);

export function byteLength(text) {
  return Buffer.byteLength(text, 'utf8');
}

export function lineCount(text) {
  return text.split('\n').length;
}

/** GitHub-style heading anchor. Kept identical to docs' own links. */
export function slug(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/\p{P}/gu, (ch) => (ch === '-' ? ch : ''))
    .replace(/\p{S}/gu, '')
    .replace(/\s/g, '-');
}

function stripFences(text) {
  const out = [];
  let fenced = false;
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      out.push('');
      continue;
    }
    out.push(fenced ? '' : line);
  }
  return out;
}

/** Anchors a reader can link to: headings plus explicit `<a id="…">` targets. */
export function anchorsOf(text) {
  const anchors = new Set();
  for (const line of stripFences(text)) {
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading) {
      anchors.add(slug(heading[1]));
      continue;
    }
    for (const match of line.matchAll(/<a\s+(?:id|name)=["']([^"']+)["']/gi)) {
      anchors.add(match[1].toLowerCase());
    }
  }
  return anchors;
}

function h2Of(text) {
  return stripFences(text)
    .map((line) => /^##\s+(.*)$/.exec(line))
    .filter(Boolean)
    .map((match) => match[1].trim());
}

function listMarkdown(root) {
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) walk(join(dir, entry.name));
        continue;
      }
      if (entry.isFile() && entry.name.endsWith('.md')) {
        files.push(relative(root, join(dir, entry.name)).split('\\').join('/'));
      }
    }
  };
  walk(root);
  return files.sort();
}

function readLinks(text) {
  const links = [];
  stripFences(text).forEach((line, index) => {
    for (const match of line.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
      links.push({ line: index + 1, target: match[1].trim() });
    }
  });
  return links;
}

function isExternal(target) {
  return /^(https?:|mailto:|data:|tel:)/i.test(target);
}

/**
 * Run every contract gate.
 * @param {string} [root] repository root
 * @returns {{ problems: string[], warnings: string[], stats: Record<string, unknown> }}
 */
export function checkInstructions(root = process.cwd()) {
  const problems = [];
  const warnings = [];
  const contractPath = join(root, 'AGENTS.md');

  if (!existsSync(contractPath)) {
    problems.push('AGENTS.md is missing');
    return { problems, warnings, stats: { markdownFiles: 0, linksChecked: 0, docsPages: 0 } };
  }

  const contract = readFileSync(contractPath, 'utf8');
  const contractBytes = byteLength(contract);
  const contractLines = lineCount(contract);

  if (contractBytes > INSTRUCTION_BUDGET_BYTES) {
    problems.push(
      `AGENTS.md is ${contractBytes} bytes, over the ${INSTRUCTION_BUDGET_BYTES}-byte budget by ${contractBytes - INSTRUCTION_BUDGET_BYTES}`,
    );
  } else if (contractBytes > WARN_BYTES) {
    warnings.push(`AGENTS.md is ${contractBytes} bytes, close to the ${INSTRUCTION_BUDGET_BYTES}-byte budget`);
  }
  if (contractLines > INSTRUCTION_MAX_LINES) {
    problems.push(`AGENTS.md is ${contractLines} lines, over the ${INSTRUCTION_MAX_LINES}-line budget`);
  } else if (contractLines > WARN_LINES) {
    warnings.push(`AGENTS.md is ${contractLines} lines, close to the ${INSTRUCTION_MAX_LINES}-line budget`);
  }

  // A second root-level copy would silently diverge from the contract.
  const claudePath = join(root, 'CLAUDE.md');
  if (existsSync(claudePath)) {
    const claude = readFileSync(claudePath, 'utf8').trim();
    if (claude !== contract.trim()) {
      problems.push('CLAUDE.md duplicates AGENTS.md with different content; use a symlink or drop the copy');
    }
  }

  // Table of contents: one entry per `##` section, no dead entries.
  const tocMatch = /(^|\n)## 目录\s*\n([\s\S]*?)(?=\n##\s)/.exec(contract);
  if (!tocMatch) {
    problems.push('AGENTS.md has no `## 目录` table of contents');
  } else {
    const tocAnchors = new Set(
      [...tocMatch[2].matchAll(/\]\(#([^)]+)\)/g)].map((match) => decodeURIComponent(match[1]).toLowerCase()),
    );
    const sections = h2Of(contract).filter((title) => title !== '目录');
    const sectionAnchors = new Set(sections.map(slug));
    for (const anchor of tocAnchors) {
      if (!sectionAnchors.has(anchor)) problems.push(`AGENTS.md table of contents links a missing section: #${anchor}`);
    }
    for (const anchor of sectionAnchors) {
      if (!tocAnchors.has(anchor)) problems.push(`AGENTS.md section is missing from the table of contents: #${anchor}`);
    }
  }

  // Every page the contract delegates to must be reachable from it.
  for (const pointer of REQUIRED_POINTERS) {
    if (!contract.includes(`](${pointer})`)) problems.push(`AGENTS.md does not link its delegated page: ${pointer}`);
    if (!existsSync(join(root, pointer))) problems.push(`delegated page is missing: ${pointer}`);
  }

  // Relative links and anchors resolve across every markdown file.
  const markdownFiles = listMarkdown(root);
  const anchorCache = new Map();
  const anchors = (file) => {
    if (!anchorCache.has(file)) anchorCache.set(file, anchorsOf(readFileSync(join(root, file), 'utf8')));
    return anchorCache.get(file);
  };
  let linksChecked = 0;
  for (const file of markdownFiles) {
    for (const { line, target } of readLinks(readFileSync(join(root, file), 'utf8'))) {
      if (!target || isExternal(target)) continue;
      linksChecked += 1;
      if (target.startsWith('#')) {
        const anchor = decodeURIComponent(target.slice(1)).toLowerCase();
        if (!anchors(file).has(anchor)) problems.push(`${file}:${line} links a missing anchor: ${target}`);
        continue;
      }
      const [pathPart, hash] = target.split('#');
      const resolved = resolve(root, dirname(file), pathPart);
      if (!existsSync(resolved)) {
        problems.push(`${file}:${line} links a missing path: ${pathPart}`);
        continue;
      }
      if (hash && pathPart.endsWith('.md')) {
        const targetFile = relative(root, resolved).split('\\').join('/');
        const anchor = decodeURIComponent(hash).toLowerCase();
        if (!anchors(targetFile).has(anchor)) {
          problems.push(`${file}:${line} links a missing anchor: ${pathPart}#${hash}`);
        }
      }
    }
  }

  // Every docs page is registered in docs/INDEX.md so the index stays complete.
  const indexText = existsSync(join(root, 'docs/INDEX.md')) ? readFileSync(join(root, 'docs/INDEX.md'), 'utf8') : '';
  const docsPages = markdownFiles.filter((file) => file.startsWith('docs/') && file !== 'docs/INDEX.md');
  for (const page of docsPages) {
    const name = page.slice('docs/'.length);
    if (!indexText.includes(`](${name})`)) problems.push(`docs/INDEX.md does not register ${page}`);
  }

  return {
    problems,
    warnings,
    stats: {
      contractBytes,
      contractLines,
      budgetBytes: INSTRUCTION_BUDGET_BYTES,
      markdownFiles: markdownFiles.length,
      linksChecked,
      docsPages: docsPages.length,
    },
  };
}
