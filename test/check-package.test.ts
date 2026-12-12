import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');

test('check-package fails when the installed bundle reports another version than the pin', () => {
  const pin = JSON.parse(readFileSync(join(root, 'kit-pin.json'), 'utf8'));
  const other = join(mkdtempSync(join(tmpdir(), 'pin-')), 'pin.json');
  writeFileSync(other, JSON.stringify({ ...pin, version: '0.0.0-test' }));
  const r = spawnSync(process.execPath, [join(root, 'scripts', 'check-package.mjs'), '--pin', other], { encoding: 'utf8' });
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stderr, /pin says 0\.0\.0-test/);
});
