import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  askKit, evaluateKit, findBash, groupPid, jsddScript, missingBundleItems, pinnedVersion, readAnswer, runJsddAsync,
  type JsddRun, type KitAnswer, type KitContext,
} from '../src/kit.ts';
import { EventEmitter } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';
import { cleanup, tempDir, writeScript } from './helpers/package-copy.ts';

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
  assert.deepEqual(evaluateKit({ ...base, run: run({ stdout: json('1.0.0-pin') }) }), { ok: true, version: '1.0.0-pin', bash: '/bin/bash' }); // kit-version-check: allow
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

// Asking the kit for a JSON answer (spec 007, AC-10).

const ask = (r: Partial<JsddRun>) => readAnswer(run(r));
const document = { schema: 'jsdd.status/1', jsdd: '1.0.0-pin', ok: true, exit: 0, data: { specs: [] }, warnings: [], errors: [] }; // kit-version-check: allow

function failure(r: KitAnswer): string {
  assert.equal(r.ok, false);
  return r.ok ? '' : r.message;
}

test('readAnswer: a good answer is returned whole', () => {
  assert.deepEqual(ask({ stdout: JSON.stringify(document) }), { ok: true, answer: document });
});

test('readAnswer: a refusal gives the kit\'s own messages, also when stderr has text', () => {
  const stdout = JSON.stringify({ ...document, ok: false, exit: 1, errors: [{ message: 'no specs/ folder' }, { message: 'second' }] });
  assert.equal(failure(ask({ status: 1, stdout, stderr: 'noise' })), 'no specs/ folder; second');
});

test('readAnswer: a failure without a JSON answer gives the exit code and the last 20 lines', () => {
  const stderr = Array.from({ length: 30 }, (_, i) => `line ${i + 1}`).join('\n');
  const m = failure(ask({ status: 3, stderr, stdout: 'out' }));
  assert.match(m, /^bin\/jsdd failed \(exit 3\):\nline 11\n/);
  assert.match(m, /line 30$/);
  assert.match(failure(ask({ status: 3, stdout: 'only stdout' })), /only stdout$/);
  assert.equal(failure(ask({ status: 3 })), 'bin/jsdd failed (exit 3)');
});

test('readAnswer: a kit that could not start gives the reason', () => {
  assert.equal(failure(ask({ status: null, stderr: 'spawn EACCES' })), 'bin/jsdd failed:\nspawn EACCES');
});

for (const [what, stdout] of [
  ['text', 'not json'],
  ['no output', ''],
  ['null', 'null'],
  ['a list', '[]'],
  ['no data', JSON.stringify({ ...document, data: undefined })],
  ['a list as data', JSON.stringify({ ...document, data: [] })],
  ['no schema', JSON.stringify({ ...document, schema: undefined })],
  ['warnings that are not a list of texts', JSON.stringify({ ...document, warnings: [1] })],
  ['ok: false without errors', JSON.stringify({ ...document, ok: false })],
] as const) {
  test(`readAnswer: exit 0 with ${what} can't be read`, () => {
    assert.match(failure(ask({ stdout })), /^bin\/jsdd gave an answer that can't be read/);
  });
}

test('readAnswer: a timeout says how long it waited', () => {
  assert.equal(failure(readAnswer(run({ status: null, timedOut: true }), 30_000)), 'bin/jsdd did not answer within 30 s');
});

/** A context whose fake bin/jsdd runs `body`. */
function context(body: string, more: Partial<KitContext> = {}): KitContext {
  const kit = bundle();
  writeScript(join(kit, 'bin', 'jsdd'), body);
  const bash = findBash(process.env, process.platform);
  assert.ok(bash, 'bash found');
  return { bash, kit, project: tempDir('jsdd project '), sessionId: 'server-session', ...more };
}

test('runJsddAsync: runs in the project folder with the arguments and the server\'s session, and no redirecting variable', async () => {
  const decoys = {
    JSDD_SESSION_ID: 'inherited', SDD_ROOT: '/decoy', SDD_REQUIREMENTS: '/decoy',
    GIT_DIR: '/decoy', GIT_WORK_TREE: '/decoy', GIT_COMMON_DIR: '/decoy', GIT_CEILING_DIRECTORIES: '/decoy',
  };
  const before = { ...process.env };
  const ctx = context('touch here; printf "%s|" "$@" "$JSDD_SESSION_ID" "$SDD_ROOT" "$SDD_REQUIREMENTS" "$GIT_DIR" "$GIT_WORK_TREE" "$GIT_COMMON_DIR" "$GIT_CEILING_DIRECTORIES"; echo err >&2; exit 4');
  try {
    Object.assign(process.env, decoys);
    const r = await runJsddAsync(ctx, ['status', '--json']);
    assert.deepEqual({ ...r, stderr: r.stderr.trim() }, { status: 4, stdout: 'status|--json|server-session|||||||', stderr: 'err', timedOut: false });
  } finally {
    for (const k of Object.keys(decoys)) {
      if (before[k] === undefined) delete process.env[k];
      else process.env[k] = before[k];
    }
  }
  assert.ok(existsSync(join(ctx.project, 'here')), 'ran in the project folder');
});

test('runJsddAsync: a character split over two writes is decoded whole', async () => {
  const r = await runJsddAsync(context("printf '\\303'; sleep 0.3; printf '\\251'"), []);
  assert.equal(r.stdout, 'é');
});

test('runJsddAsync: gives up on a kit that never answers, though its child still holds the pipes', async () => {
  // `cd /` keeps the leftover sleep out of the temp folders, which Windows could not delete otherwise.
  const ctx = context('cd /\nsleep 5\necho late', { timeoutMs: 500 });
  const start = performance.now();
  const r = await runJsddAsync(ctx, []);
  assert.ok(performance.now() - start < 4000, 'did not wait for the child');
  assert.equal(r.timedOut, true);
  assert.match(failure(await askKit(ctx, [])), /did not answer within 0\.5 s \(project folder: /);
});

test('askKit: a missing project folder, or a file, is named and nothing is run', async () => {
  const ctx = context('echo should not run');
  const missing = join(ctx.project, 'missing');
  assert.equal(failure(await askKit({ ...ctx, project: missing }, [])), `the project folder ${missing} does not exist or is not a folder`);
  const file = join(ctx.project, 'file');
  writeFileSync(file, '');
  assert.match(failure(await askKit({ ...ctx, project: file }, [])), /is not a folder$/);
});

test('askKit: a failure names the project folder once', async () => {
  const ctx = context('echo broken >&2; exit 2');
  assert.equal(failure(await askKit(ctx, [])), `bin/jsdd failed (exit 2):\nbroken (project folder: ${ctx.project})`);
  const named = context('echo "bad: $JSDD_TEST_FOLDER" >&2; exit 2');
  process.env.JSDD_TEST_FOLDER = named.project;
  try {
    assert.equal(failure(await askKit(named, [])), `bin/jsdd failed (exit 2):\nbad: ${named.project}`);
  } finally {
    delete process.env.JSDD_TEST_FOLDER;
  }
});

test('readAnswer: a refusal keeps the kit\'s data, when it gave any', () => {
  const refused = { ...document, ok: false, exit: 6, data: { outcome: 'held_by_other' }, errors: [{ message: 'taken' }] };
  assert.deepEqual(ask({ status: 6, stdout: JSON.stringify(refused) }), { ok: false, message: 'taken', answer: refused });
  assert.deepEqual(ask({ status: 1, stdout: JSON.stringify({ ...refused, data: null }) }), { ok: false, message: 'taken' });
});

test('askKit: a refusal with data does not name the project folder', async () => {
  const refused = JSON.stringify({ ...document, ok: false, exit: 1, errors: [{ message: 'taken' }] });
  assert.equal(failure(await askKit(context(`echo '${refused}'; exit 1`), [], { kind: 'change' })), 'taken');
});

test('askKit: a change that takes too long is left to finish, and the message says so', async () => {
  // DEC-21. `cd /` keeps the leftover command out of the temp folders.
  const marker = join(tempDir('jsdd-marker-'), 'finished');
  const ctx = context(`cd /\nsleep 1.5\necho late\n: > "${marker.replace(/\\/g, '/')}"`, { timeoutMs: 300 });
  const start = performance.now();
  assert.match(
    failure(await askKit(ctx, [], { kind: 'change' })),
    /^bin\/jsdd did not answer within 0\.3 s; it may still finish, so check the project status before trying again/,
  );
  assert.ok(performance.now() - start < 1400, 'did not wait for it');
  assert.ok(!existsSync(marker));
  for (let i = 0; i < 50 && !existsSync(marker); i++) await sleep(100);
  assert.ok(existsSync(marker), 'the command finished on its own');
});

test('readAnswer: a change shows no way around a rule, also without data; a read is passed on as it is', () => {
  const stdout = JSON.stringify({ ...document, ok: false, exit: 1, data: null, errors: [{ message: 'taken; use --force if it is gone' }] });
  assert.equal(failure(readAnswer(run({ status: 1, stdout }), 1000, 'change')), 'taken');
  assert.equal(failure(readAnswer(run({ status: 1, stdout }), 1000)), 'taken; use --force if it is gone');
  const ok = JSON.stringify({ ...document, warnings: ['all ticked; next: /jsdd:verify 001'] });
  assert.deepEqual(readAnswer(run({ stdout: ok }), 1000, 'change'), { ok: true, answer: { ...document, warnings: ['all ticked'] } });
});

/** A fake kit that starts two Node.js programs, each of which writes its pid and would run for 20 s. */
function busyContext(): { ctx: KitContext; pids: () => Promise<number[]> } {
  const dir = tempDir('jsdd-busy-');
  const script = join(dir, 'busy.mjs');
  writeFileSync(script, "import { writeFileSync } from 'node:fs';\nwriteFileSync(process.argv[2], String(process.pid));\nsetTimeout(() => {}, 20_000);\n");
  const slash = (p: string) => p.replace(/\\/g, '/');
  const start = (name: string) => `"${slash(process.execPath)}" "${slash(script)}" "${slash(join(dir, name))}"`;
  const ctx = context(`cd /\n${start('a')} &\n${start('b')}\necho not reached`);
  return {
    ctx,
    pids: async () => {
      const files = ['a', 'b'].map((n) => join(dir, n));
      for (let i = 0; i < 100 && !files.every((f) => existsSync(f) && readFileSync(f, 'utf8')); i++) await sleep(50);
      return files.map((f) => Number(readFileSync(f, 'utf8')));
    },
  };
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

test('askKit: a check over its limit is stopped with everything it started, and the message names the setting', async () => {
  const { ctx, pids } = busyContext();
  const answer = askKit(ctx, [], { kind: 'check', timeoutMs: 3000 });
  const started = await pids();
  assert.deepEqual(started.map(isRunning), [true, true]);
  assert.match(failure(await answer), /^tick_task was not finished after 3 s and was stopped, with everything it started\. The task stays claimed and unticked, unless the check had just passed: then the next tick_task says it is ticked\. JSDD_MCP_CHECK_TIMEOUT_SECONDS /);
  assert.deepEqual(started.map(isRunning), [false, false]);
});

test('askKit: a cancelled check is stopped with everything it started; one cancelled before it starts never runs', async () => {
  const { ctx, pids } = busyContext();
  const cancel = new AbortController();
  const answer = askKit(ctx, [], { kind: 'check', signal: cancel.signal });
  const started = await pids();
  cancel.abort();
  assert.match(failure(await answer), /^the call was cancelled and stopped, with everything it started\. The task stays claimed and unticked, unless the check had just passed/);
  assert.deepEqual(started.map(isRunning), [false, false]);

  const ran = context('touch ran');
  assert.match(failure(await askKit(ran, [], { kind: 'check', signal: cancel.signal })), /^the call was cancelled/);
  assert.ok(!existsSync(join(ran.project, 'ran')));
});

test('runJsddAsync: a check that ends in time gives its own output, exit code and nothing else', async () => {
  const r = await runJsddAsync(context('echo out; echo err >&2; exit 3'), [], { kind: 'check' });
  assert.deepEqual({ ...r, stdout: r.stdout.trim(), stderr: r.stderr.trim() }, { status: 3, stdout: 'out', stderr: 'err', timedOut: false });
});

/** A child whose stderr is written by the test. groupPid needs nothing else of it. */
function fakeChild() {
  const child = Object.assign(new EventEmitter(), { stderr: new EventEmitter() });
  let text = '';
  return {
    child,
    text: () => text,
    write: (part: string) => {
      text += part;
      child.stderr.emit('data', part);
    },
  };
}

test('groupPid: a pid that is already there, that comes late, and that comes in two pieces', async () => {
  const early = fakeChild();
  early.write('123\r\nmore');
  assert.equal(await groupPid(early.child, early.text, 1000), '123');

  const late = fakeChild();
  const pid = groupPid(late.child, late.text, 1000);
  setTimeout(() => late.write('12'), 20);
  setTimeout(() => late.write('34\n'), 60);
  assert.equal(await pid, '1234', 'not the first piece alone');
});

test('groupPid: tells a child that closed without a pid from one that says nothing', async () => {
  const closed = fakeChild();
  setTimeout(() => closed.child.emit('close'), 20);
  assert.equal(await groupPid(closed.child, closed.text, 1000), 'closed');
  const silent = fakeChild();
  assert.equal(await groupPid(silent.child, silent.text, 50), 'silent');
});

test('askKit: a check cancelled right after the call never finishes', async () => {
  const dir = tempDir('jsdd-early-');
  const slash = (p: string) => p.replace(/\\/g, '/');
  const script = join(dir, 'late.mjs');
  const marker = join(dir, 'finished');
  writeFileSync(script, "import { writeFileSync } from 'node:fs';\nsetTimeout(() => writeFileSync(process.argv[2], ''), 3000);\n");
  const ctx = context(`cd /\n"${slash(process.execPath)}" "${slash(script)}" "${slash(marker)}"\necho done`);
  const cancel = new AbortController();
  const answer = askKit(ctx, [], { kind: 'check', signal: cancel.signal });
  cancel.abort();
  assert.match(failure(await answer), /^the call was cancelled/);
  await sleep(6000);
  assert.ok(!existsSync(marker));
});
