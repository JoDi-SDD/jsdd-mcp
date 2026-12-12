import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const script = join(import.meta.dirname, '..', 'scripts', 'check-kit-version-source.mjs');

function scan(line: string) {
  const root = mkdtempSync(join(tmpdir(), 'kit-version-'));
  writeFileSync(join(root, 'kit-pin.json'), '{"version":"0.12.2"}\n'); // kit-version-check: allow
  mkdirSync(join(root, 'src'));
  writeFileSync(join(root, 'src', 'probe.ts'), `${line}\n`);
  return spawnSync(process.execPath, [script, '--root', root], { encoding: 'utf8' });
}

// Each fixture line carries the opt-out marker in a trailing comment, outside the string
// written to the temp tree, so the repository scan below doesn't flag this file.
const flagged = [
  'JSDD_VERSION=v0.12.2', // kit-version-check: allow
  'KIT_VERSION: 0.12.2', // kit-version-check: allow
  'kit_version: 0.12.2', // kit-version-check: allow
  'kit-version: 0.12.2', // kit-version-check: allow
  'const kitVersion = "0.12.2";', // kit-version-check: allow
  'PINNED_KIT_VERSION=0.12.2', // kit-version-check: allow
  'const pinnedKitVersion = "0.12.2";', // kit-version-check: allow
  'jsdd 0.12.2', // kit-version-check: allow
];

const clean = [
  '{ "name": "jsdd-mcp", "version": "0.0.0" }',
  'toolkit 1.2.3',
  'const v = "kit 9.9.9"; // ' + 'kit-version-check: allow',
];

for (const line of flagged) {
  test(`flags a kit version in: ${line}`, () => {
    const r = scan(line);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /src[\\/]probe\.ts:1/);
  });
}

for (const line of clean) {
  test(`does not flag: ${line}`, () => {
    const r = scan(line);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });
}

test('the repository states the kit version only in kit-pin.json', () => {
  const r = spawnSync(process.execPath, [script], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
