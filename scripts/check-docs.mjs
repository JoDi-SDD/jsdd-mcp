#!/usr/bin/env node
// R1 and R10: the README documents the build and test commands, and the constitution names
// the test command.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(root, f), 'utf8');
const problems = [];

const constitution = read('specs/constitution.md').match(/^- \*\*Test command:\*\*(.*)$/m)?.[1] ?? '';
if (!constitution.includes('`npm test`')) problems.push('specs/constitution.md "Test command" does not name `npm test`');
const scripts = JSON.parse(read('package.json')).scripts ?? {};
if (!scripts.test || !scripts.build) problems.push('package.json lacks a build or test script');
const readme = read('README.md');
for (const cmd of ['npm ci', 'npm run build', 'npm test']) {
  if (!readme.includes(cmd)) problems.push(`README.md does not document \`${cmd}\``);
}
// Spec 006: the README explains the skills startup message, and describes the server as it is.
if (!readme.includes("a bundled skill can't be served")) problems.push("README.md does not explain the startup message `a bundled skill can't be served`");
// Spec 007: the README documents the tools and how to name the project folder.
for (const name of ['get_status', 'get_coverage', 'JSDD_MCP_PROJECT', 'SDD_REQUIREMENTS']) {
  if (!readme.includes(`\`${name}\``)) problems.push(`README.md does not document \`${name}\``);
}
// Spec 008: and the tools that change claims and tick tasks, with the time limit for checks.
for (const name of ['claim_task', 'tick_task', 'release_claim', 'JSDD_MCP_CHECK_TIMEOUT_SECONDS']) {
  if (!readme.includes(`\`${name}\``)) problems.push(`README.md does not document \`${name}\``);
}
for (const outdated of ["it can't claim or tick work yet", 'Both tools only read', 'it has no tools yet', 'an empty server builds and runs', 'writes one line to stderr']) {
  if (readme.includes(outdated)) problems.push(`README.md still says "${outdated}"`);
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('README and constitution document the build and test commands, and the README the skills startup check and the tools');
