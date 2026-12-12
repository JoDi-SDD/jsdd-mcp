// The startup check (FR-KIT-01, FR-KIT-02) on a copy of the built package, one broken thing per case.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { delimiter, join } from 'node:path';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { copyPackage, discover, envWithPath, initialize, repoRoot, startServer, writeScript } from './helpers/package-copy.ts';

const pinned = (JSON.parse(readFileSync(join(repoRoot, 'kit-pin.json'), 'utf8')) as { version: string }).version;
const fakeVersion = (v: string) => `echo '{"ok":true,"data":{"version":"${v}"}}'`;

function assertRefused(r: { code: number | null; stdout: string; stderr: string }) {
  assert.equal(r.code, 1, r.stderr);
  assert.equal(r.stdout, '', 'answered nothing on stdout');
}

test('starts with the bundled kit, ignoring a decoy kit in the working folder and on PATH', async () => {
  const dir = copyPackage();
  const decoy = mkdtempSync(join(tmpdir(), 'jsdd-decoy-'));
  mkdirSync(join(decoy, 'kit', 'bin'), { recursive: true });
  writeScript(join(decoy, 'kit', 'bin', 'jsdd'), fakeVersion('9.9.9')); // kit-version-check: allow
  const env = envWithPath(`${join(decoy, 'kit', 'bin')}${delimiter}${process.env.PATH ?? process.env.Path ?? ''}`);
  const r = await startServer(dir, initialize, { cwd: decoy, env });
  assert.equal(r.code, 0, r.stderr);
  const reply = JSON.parse(r.stdout.split('\n')[0]) as { id: number; result?: { serverInfo?: { name: string } } };
  assert.equal(reply.result?.serverInfo?.name, 'jsdd-mcp');
});

for (const request of [initialize, discover]) {
  test(`refuses a kit whose version differs from the pin (${request.method})`, async () => {
    const dir = copyPackage();
    writeScript(join(dir, 'kit', 'bin', 'jsdd'), fakeVersion('0.0.0-other')); // kit-version-check: allow
    const r = await startServer(dir, request);
    assertRefused(r);
    assert.match(r.stderr, /version 0\.0\.0-other/);
    assert.ok(r.stderr.includes(`built for kit ${pinned}`), r.stderr);
    assert.match(r.stderr, /Reinstall jsdd-mcp/);
  });
}

for (const item of ['skills', 'bin/jsdd', 'templates', 'starters']) {
  test(`refuses a bundle missing ${item}`, async () => {
    const dir = copyPackage();
    rmSync(join(dir, 'kit', item), { recursive: true });
    const r = await startServer(dir, initialize);
    assertRefused(r);
    assert.ok(r.stderr.includes(`missing ${item}`), r.stderr);
  });
}

test('refuses to start when no bash can be found', async () => {
  const dir = copyPackage();
  const empty = mkdtempSync(join(tmpdir(), 'jsdd-empty-path-'));
  const r = await startServer(dir, initialize, { env: envWithPath(empty) });
  assertRefused(r);
  assert.match(r.stderr, /bash is required/);
  assert.match(r.stderr, /Git Bash/);
});

test('refuses to start when bin/jsdd fails, showing the end of its error output', async () => {
  const dir = copyPackage();
  writeScript(join(dir, 'kit', 'bin', 'jsdd'), 'for i in 1 2 3 4 5 6 7 8 9 10; do echo "err line $i" >&2; done; exit 3');
  const r = await startServer(dir, initialize);
  assertRefused(r);
  assert.match(r.stderr, /exit 3/);
  assert.match(r.stderr, /err line 10/);
});

test('refuses to start when bin/jsdd gives no version, quoting its output', async () => {
  const dir = copyPackage();
  writeScript(join(dir, 'kit', 'bin', 'jsdd'), 'echo not json');
  const r = await startServer(dir, initialize);
  assertRefused(r);
  assert.match(r.stderr, /gave no version/);
  assert.match(r.stderr, /not json/);
});
