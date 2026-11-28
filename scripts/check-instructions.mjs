#!/usr/bin/env node
// Instruction-file contract gate, CLI form.
// `npm run check:instructions`; CI runs it right after the test suite.
import { checkInstructions } from './instructions.mjs';

const { problems, warnings, stats } = checkInstructions(process.cwd());

console.log(
  `instructions: AGENTS.md ${stats.contractBytes}/${stats.budgetBytes} bytes, ${stats.contractLines} lines; ` +
    `${stats.markdownFiles} markdown files, ${stats.linksChecked} links, ${stats.docsPages} docs pages`,
);

for (const warning of warnings) console.log(`warning: ${warning}`);
for (const problem of problems) console.log(`error: ${problem}`);

if (problems.length > 0) {
  console.log(`check-instructions: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log('check-instructions: ok');
