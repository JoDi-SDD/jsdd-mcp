import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { evaluateKit, findBash, jsddScript, missingBundleItems, pinnedVersion, type JsddRun } from '../src/kit.ts';
import { cleanup, tempDir } from './helpers/package-copy.ts';

after(cleanup);

function bundle(): string {
  const kit = tempDir('jsdd-kit-');
  for (const d of ['skills', 'bin', 'templates', 'starters']) mkdirSync(join(kit, d));
  writeFileSync(join(kit, 'bin', 'jsdd'), '#!/usr/bin/env bash\n');
  return kit;
}

test('missingBundleItems: a complete bundle has nothing missing', () => {
  assert.deepEqual(missingBundleItems(bundle()), []);
});

for (const item of ['skills', 'bin/jsdd', 'templates', 'starters']) {
  test(`missingBundleItems: names ${item} when it is missing`, () => {
    const kit = bundle();
    rmSync(join(kit, item), { recursive: true });
    assert.deepEqual(missingBundleItems(kit), [item === 'bin/jsdd' ? item : `${item}/`]);
  });
}

test('missingBundleItems: bin/jsdd must be a file', () => {
  const kit = bundle();
  rmSync(join(kit, 'bin', 'jsdd'));
  mkdirSync(join(kit, 'bin', 'jsdd'));
  assert.deepEqual(missingBundleItems(kit), ['bin/jsdd']);
});

test('missingBundleItems: a missing kit folder misses everything', () => {
  assert.equal(missingBundleItems(join(tmpdir(), 'no-such-kit-folder')).length, 4);
});

const files = (...paths: string[]) => (p: string) => paths.includes(p);

test('findBash: POSIX takes the first bash on PATH', () => {
  const env = { PATH: '/opt/x/bin:/usr/local/bin:/bin' };
  assert.equal(findBash(env, 'linux', files('/usr/local/bin/bash', '/bin/bash')), '/usr/local/bin/bash');
  assert.equal(findBash(env, 'darwin', files()), undefined);
});

test('findBash: Windows skips the WSL launchers in System32 and WindowsApps', () => {
  const env = {
    Path: 'C:\\Windows\\System32;C:\\Users\\me\\AppData\\Local\\Microsoft\\WindowsApps;C:\\tools\\bash',
  };
  const isFile = files(
    'C:\\Windows\\System32\\bash.exe',
    'C:\\Users\\me\\AppData\\Local\\Microsoft\\WindowsApps\\bash.exe',
    'C:\\tools\\bash\\bash.exe',
  );
  assert.equal(findBash(env, 'win32', isFile), 'C:\\tools\\bash\\bash.exe');
});

test('findBash: Windows falls back to Git Bash next to git.exe', () => {
  const env = { Path: 'C:\\Windows\\System32;C:\\Program Files\\Git\\cmd' };
  const isFile = files('C:\\Windows\\System32\\bash.exe', 'C:\\Program Files\\Git\\cmd\\git.exe', 'C:\\Program Files\\Git\\bin\\bash.exe');
  assert.equal(findBash(env, 'win32', isFile), 'C:\\Program Files\\Git\\bin\\bash.exe');
});

test('findBash: Windows with neither bash nor git finds nothing', () => {
  assert.equal(findBash({ PATH: 'C:\\Windows\\System32' }, 'win32', files('C:\\Windows\\System32\\bash.exe')), undefined);
});

test('jsddScript: the path bash gets has no backslash', () => {
  assert.equal(jsddScript('C:\\pkg\\kit'), 'C:/pkg/kit/bin/jsdd');
  assert.ok(!jsddScript(bundle()).includes('\\'));
});

test('pinnedVersion: reads kit-pin.json', () => {
  const root = tempDir('jsdd-pin-');
  writeFileSync(join(root, 'kit-pin.json'), '{"version":"0.0.0-pin"}\n'); // kit-version-check: allow
  assert.equal(pinnedVersion(root), '0.0.0-pin');
});

const run = (r: Partial<JsddRun>): JsddRun => ({ status: 0, stdout: '', stderr: '', timedOut: false, ...r });
const json = (version: string) => JSON.stringify({ ok: true, data: { version } });
const base = { kit: '/pkg/kit', missing: [] as string[], bash: '/bin/bash', pinned: '1.0.0-pin' }; // kit-version-check: allow

function message(f: Parameters<typeof evaluateKit>[0]): string {
  const r = evaluateKit(f);
  assert.equal(r.ok, false);
  return r.ok ? '' : r.message;
}

test('evaluateKit: passes when the reported version is the pinned one', () => {
  assert.deepEqual(evaluateKit({ ...base, run: run({ stdout: json('1.0.0-pin') }) }), { ok: true, version: '1.0.0-pin' }); // kit-version-check: allow
});

test('evaluateKit: names missing items and says to reinstall', () => {
  const m = message({ kit: '/pkg/kit', missing: ['skills/', 'starters/'] });
  assert.match(m, /missing skills\/, starters\/ in \/pkg\/kit/);
  assert.match(m, /Reinstall jsdd-mcp/);
});

test('evaluateKit: says bash is required and names Git Bash', () => {
  const m = message({ kit: '/pkg/kit', missing: [] });
  assert.match(m, /bash is required/);
  assert.match(m, /Git Bash/);
});

test('evaluateKit: a failing bin/jsdd shows the exit code and the last lines of its stderr', () => {
  const stderr = Array.from({ length: 30 }, (_, i) => `line ${i + 1}`).join('\n');
  const m = message({ ...base, run: run({ status: 3, stderr }) });
  assert.match(m, /exit 3/);
  assert.match(m, /line 30$/);
  assert.match(m, /line 11\n/);
  assert.doesNotMatch(m, /line 10\n/);
});

test('evaluateKit: output with no version is quoted', () => {
  const m = message({ ...base, run: run({ stdout: 'not json' }) });
  assert.match(m, /gave no version/);
  assert.match(m, /not json/);
});

test('evaluateKit: a timeout says so', () => {
  assert.match(message({ ...base, run: run({ status: null, timedOut: true }) }), /timed out/);
});

test('evaluateKit: a missing jq comes through in the kit\'s own words', () => {
  const m = message({ ...base, run: run({ status: 2, stderr: 'JSON output needs jq: https://jqlang.github.io/jq/\n' }) });
  assert.match(m, /JSON output needs jq/);
});

test('evaluateKit: a different version names both and says to reinstall', () => {
  const m = message({ ...base, run: run({ stdout: json('0.0.0-other') }) });
  assert.match(m, /version 0\.0\.0-other/);
  assert.match(m, /built for kit 1\.0\.0-pin/);
  assert.match(m, /Reinstall jsdd-mcp/);
});
