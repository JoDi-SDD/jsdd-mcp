// The package-copy helper cleans up after itself, and so do the startup tests that use it (A1/G4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanup, copyPackage, repoRoot, tempDir } from './helpers/package-copy.ts';

const marker = join(repoRoot, 'node_modules', '@modelcontextprotocol', 'server', 'package.json');

function exists(p: string): boolean {
  try {
    lstatSync(p);
    return true;
  } catch {
    return false;
  }
}

test('cleanup removes package copies and temp folders, but not the linked node_modules', () => {
  const copy = copyPackage();
  const other = tempDir('jsdd-cleanup-');
  assert.ok(exists(join(copy, 'node_modules')), 'the copy links node_modules');
  cleanup();
  assert.equal(exists(join(copy, 'node_modules')), false, 'the link is gone');
  assert.equal(existsSync(copy), false, 'the copy is gone');
  assert.equal(existsSync(other), false, 'the temp folder is gone');
  assert.ok(existsSync(marker), 'a file inside the repository node_modules survives');
});

function withoutTestContext(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return env;
}

/**
 * Run one test file in a child process with its own temp folder, and check it ran, passed, and
 * left that folder empty. The fixed reporter keeps the summary lines the same on every Node line.
 */
function runLeavesTempEmpty(file: string) {
  const tmp = mkdtempSync(join(tmpdir(), 'jsdd-child-tmp-'));
  try {
    const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', join(repoRoot, 'test', file)], {
      cwd: repoRoot,
      encoding: 'utf8',
      // Without NODE_TEST_CONTEXT, which the outer runner sets, a nested run would skip its tests.
      env: { ...withoutTestContext(), TMPDIR: tmp, TEMP: tmp, TMP: tmp },
      timeout: 300_000,
    });
    const out = r.stdout + r.stderr;
    assert.equal(r.status, 0, out);
    assert.match(r.stdout, /ℹ pass [1-9]\d*\b/, `ran at least one test:\n${out}`);
    for (const line of ['ℹ fail 0', 'ℹ skipped 0', 'ℹ todo 0']) assert.ok(r.stdout.includes(line), `${line}:\n${out}`);
    assert.deepEqual(readdirSync(tmp), [], 'temp folder left empty');
    assert.ok(existsSync(marker), 'a file inside the repository node_modules survives');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

for (const file of ['claim.test.ts', 'kit-startup.test.ts', 'kit.test.ts', 'release.test.ts', 'skills-startup.test.ts', 'stop.test.ts', 'tick.test.ts', 'tools.test.ts']) {
  test(`${file} leaves nothing in the temp folder`, () => runLeavesTempEmpty(file));
}
