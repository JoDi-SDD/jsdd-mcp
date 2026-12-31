// Stopping a check, answering meanwhile, and a server killed at any point (FR-WORK-03, NFR-STATE-01;
// spec 008 AC-11, AC-13, AC-15).
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import type { Client } from '@modelcontextprotocol/client';
import type { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { cleanup, tempDir } from './helpers/package-copy.ts';
import { callOk, callRefused, claims, connect, eras, isTicked, jsdd, kitAnswer, withServer, workProject, type WorkTask } from './helpers/project.ts';

after(cleanup);

const CHECK_SECONDS = 8;

/**
 * A project whose T1 has a check that starts a second Node.js program and passes after CHECK_SECONDS.
 * Both write their pid. The servers get a temp folder of their own, since a stopped kit command
 * leaves its temp files behind.
 */
function slowProject(more: WorkTask[] = []) {
  const project = workProject([{ check: 'node slow.mjs', parallel: true }, ...more]);
  writeFileSync(
    join(project, 'slow.mjs'),
    `import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const child = process.argv[2] === 'child';
writeFileSync(child ? 'pid-child' : 'pid-check', String(process.pid));
if (!child) spawn(process.execPath, ['slow.mjs', 'child'], { stdio: 'inherit' });
setTimeout(() => {}, ${CHECK_SECONDS * 1000});
`,
  );
  const tmp = tempDir('jsdd-server-tmp-');
  return { project, env: { TMPDIR: tmp, TEMP: tmp, TMP: tmp } };
}

async function until(what: string, done: () => boolean, seconds = 15): Promise<void> {
  for (const end = performance.now() + seconds * 1000; !done(); await sleep(50)) {
    assert.ok(performance.now() < end, `${what} within ${seconds} s`);
  }
}

/** Wait until the check and its second program run, and return their pids. */
async function checkPids(project: string): Promise<number[]> {
  const files = ['pid-check', 'pid-child'].map((f) => join(project, f));
  await until('the check starts', () => files.every((f) => existsSync(f) && readFileSync(f, 'utf8') !== ''));
  return files.map((f) => Number(readFileSync(f, 'utf8')));
}

function isRunning(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function assertStopped(project: string, pids: number[]): Promise<void> {
  assert.deepEqual(pids.map(isRunning), [false, false], 'the check and what it started are gone');
  await sleep((CHECK_SECONDS + 1) * 1000);
  assert.equal(isTicked(project, 'T1'), false, 'not ticked later either');
  assert.deepEqual(claims(project).map((c) => [c.task, c.done]), [['T1', false]], 'still claimed');
}

const T1 = { spec: '001', task: 'T1' };

for (const era of eras) {
  test(`a check over the time limit is stopped, and the error names the limit and the setting (${era.era})`, async () => {
    // AC-11
    const { project, env } = slowProject();
    await withServer(era, { cwd: project, env: { ...env, JSDD_MCP_CHECK_TIMEOUT_SECONDS: '5' } }, async (client) => {
      await callOk(client, 'claim_task', T1);
      const tick = callRefused(client, 'tick_task', T1);
      const pids = await checkPids(project);
      assert.match((await tick).message, /longer than 5 s and was stopped; the task stays claimed\. JSDD_MCP_CHECK_TIMEOUT_SECONDS/);
      await assertStopped(project, pids);
    });
  });

  test(`a cancelled call stops its check, and status is answered while the check runs (${era.era})`, async () => {
    const { project, env } = slowProject();
    await withServer(era, { cwd: project, env }, async (client) => {
      await callOk(client, 'claim_task', T1);
      const cancel = new AbortController();
      let ended = false;
      const tick = client.callTool({ name: 'tick_task', arguments: T1 }, { signal: cancel.signal }).then(
        () => (ended = true),
        () => (ended = true),
      );
      const pids = await checkPids(project);
      // AC-13
      assert.equal((await callOk(client, 'get_status')).data.specs[0].task_claims[0].task, 'T1');
      assert.equal(ended, false, 'the check is still running');
      assert.deepEqual(pids.map(isRunning), [true, true]);
      // AC-11
      cancel.abort();
      await tick;
      await until('the check stops', () => !pids.some(isRunning), 6);
      await assertStopped(project, pids);
    });
  });
}

/** Kill the server outright, as a crash would. */
function kill(client: Client): void {
  const { pid } = client.transport as StdioClientTransport;
  assert.ok(pid);
  process.kill(pid, 'SIGKILL');
}

const locks = (project: string) => kitAnswer(project, 'claims').data.locks;

test('a server killed while idle or during a check loses no claim and ticks only what passed', async () => {
  // AC-15
  const { project, env } = slowProject([{ check: 'true', parallel: true }, { check: 'true', parallel: true }]);
  const idle = await connect(eras[1], { cwd: project, env });
  await callOk(idle, 'claim_task', { spec: '001', task: 'T2' });
  kill(idle);
  await idle.close();
  assert.deepEqual(claims(project).map((c) => c.task), ['T2']);

  const busy = await connect(eras[1], { cwd: project, env });
  await callOk(busy, 'claim_task', T1);
  const tick = busy.callTool({ name: 'tick_task', arguments: T1 }).catch(() => {});
  const pids = await checkPids(project);
  kill(busy);
  await tick;
  await busy.close();
  assert.equal(isTicked(project, 'T1'), false, 'the check has not passed yet');
  assert.deepEqual(claims(project).map((c) => c.task).sort(), ['T1', 'T2']);
  jsdd(project, 'other', 'claim', '001', 'T3');

  // The check outlives the server. Its task is ticked when it passes, and never before.
  await until('the check ends', () => !pids.some(isRunning), CHECK_SECONDS + 10);
  await until('its claim is marked done', () => claims(project).some((c) => c.task === 'T1' && c.done));
  assert.equal(isTicked(project, 'T1'), true);
});

test('a server killed during a claim leaves a whole claim or none, and blocks nobody', async () => {
  // AC-15, at ten moments of a claim
  const rounds = 10;
  const project = workProject(Array.from({ length: rounds * 2 + 1 }, () => ({ check: 'true', parallel: true })));
  const tmp = tempDir('jsdd-server-tmp-');
  const start = async () => {
    const client = await connect(eras[1], { cwd: project, env: { TMPDIR: tmp, TEMP: tmp, TMP: tmp } });
    await client.listTools(); // until it answers, the server may still be starting
    return client;
  };
  const claimBy = (client: Client, n: number) => client.callTool({ name: 'claim_task', arguments: { spec: '001', task: `T${n}` } });

  const timed = await start();
  const began = performance.now();
  await claimBy(timed, rounds * 2 + 1);
  const claimMs = performance.now() - began;
  await timed.close();

  let hits = 0;
  for (let n = 1; n <= rounds; n++) {
    const client = await start();
    let answered = false;
    const claim = claimBy(client, n).then(
      () => (answered = true),
      () => {},
    );
    await sleep((n * claimMs) / rounds);
    kill(client);
    await claim;
    await client.close();
    const mine = () => claims(project).filter((c) => c.task === `T${n}`);
    // The claim goes on after the server is gone, and holds the spec's lock for a moment.
    for (const end = performance.now() + 5000; mine().length === 0 && performance.now() < end; ) await sleep(50);
    await until('no lock is left', () => locks(project).length === 0);
    jsdd(project, 'other', 'claim', '001', `T${rounds + n}`);
    for (const { owner } of mine()) assert.match(owner, /^[0-9a-f-]{36}$/, "a whole claim has its server's session");
    if (!answered && mine().length === 1) hits++;
  }
  assert.ok(hits > 0, `a server was killed before it answered, and its claim was still made (a claim takes ${Math.round(claimMs)} ms)`);
});
