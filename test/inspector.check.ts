// Failure paths of the three Inspector scripts (spec 005 AC-7, AC-8; spec 006 AC-11; spec 007 AC-13; spec 008 AC-19). Outside the npm test glob, because it
// downloads MCP Inspector: run with `npm run test:inspector`, as the CI inspector job does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');

function run(script: string, server: string[]) {
  return spawnSync(process.execPath, [join(root, 'scripts', script), '--server', ...server], {
    cwd: root,
    encoding: 'utf8',
    timeout: 600_000,
  });
}

test('the Inspector gate fails against a command that is not an MCP server', () => {
  const r = run('inspector-gate.mjs', [process.execPath, '-e', '""']);
  assert.notEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stderr, /inspector gate failed on the legacy era: tools\/list/);
});

test('the Inspector gate fails on skills/list against a server without the Skills extension', () => {
  const r = run('inspector-gate.mjs', [process.execPath, join('fixtures', 'no-elicit-server.ts')]);
  assert.notEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stderr, /inspector gate passed on the legacy era: tools\/list/);
  assert.match(r.stderr, /inspector gate failed on the legacy era: skills\/list/);
});

test('the Inspector gate fails on tools/call when a tool returns an error', () => {
  const r = run('inspector-gate.mjs', [process.execPath, join('fixtures', 'no-project-server.ts')]);
  assert.notEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stderr, /inspector gate passed on the legacy era: tools\/list/);
  assert.match(r.stderr, /inspector gate passed on the legacy era: skills\/list/);
  assert.match(r.stderr, /inspector gate failed on the legacy era: tools\/call get_status/);
  assert.match(r.stdout + r.stderr, /no specs\/ folder/);
});

test('the legacy elicitation check fails when the tool answers without asking', () => {
  const r = run('check-legacy-elicitation.mjs', [process.execPath, join('fixtures', 'no-elicit-server.ts')]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /step 3 \(tool call asks the client\)/);
});

test('the work tools check fails against a server without them, naming the era and the step', () => {
  const r = run('check-work-tools.mjs', [process.execPath, join(root, 'fixtures', 'no-elicit-server.ts')]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /failed on the legacy era: claim the next task/);
});
