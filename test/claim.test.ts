// claim_task: one holder per task, the kit's verdict, and what a refusal says (FR-WORK-01; spec 008 AC-1 to AC-5).
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { findBash, jsddScript } from '../src/kit.ts';
import { cleanup, repoRoot } from './helpers/package-copy.ts';
import { callOk, callRefused, claims, eras, withServer, workProject } from './helpers/project.ts';

after(cleanup);

for (const era of eras) {
  test(`claims a named task for the server's session, and says when it already had it (${era.era})`, async () => {
    const project = workProject([{ check: 'true' }, { check: 'true' }]);
    await withServer(era, { cwd: project }, async (client) => {
      // AC-1
      const first = await callOk(client, 'claim_task', { spec: '001', task: 'T1' });
      assert.equal(first.data.outcome, 'claimed');
      assert.equal(first.data.task, 'T1');
      const listed = claims(project);
      assert.deepEqual(listed, [{ task: 'T1', owner: first.data.claim.owner, done: false }]);
      assert.match(listed[0].owner, /^[0-9a-f-]{36}$/, "the server's own session");
      // AC-5
      const again = await callOk(client, 'claim_task', { spec: '1', task: 't1' });
      assert.equal(again.data.outcome, 'already_yours');
      assert.deepEqual(claims(project), listed);
    });
  });

  test(`refuses a task that waits, is ticked or doesn't exist, with the kit's reason (${era.era})`, async () => {
    // AC-2
    const project = workProject([{ check: 'true', ticked: true }, { check: 'true' }, { check: 'true' }]);
    await withServer(era, { cwd: project }, async (client) => {
      for (const [spec, task, reason, message] of [
        ['001', 'T3', 'waits_on', /waits on T2/],
        ['001', 'T1', 'already_ticked', /already ticked/],
        ['001', 'T9', 'no_such_task', /no task T9/],
        ['404', 'T1', 'no_tasks_md', /no spec 404/],
      ] as const) {
        const r = await callRefused(client, 'claim_task', { spec, task });
        assert.ok(r.message.startsWith(`Could not claim ${spec} ${task}: `), r.message);
        assert.match(r.message, message);
        assert.equal(r.data.reason, reason);
      }
      assert.deepEqual(claims(project), []);
    });
  });

  test(`without a task, claims the next one, until every task is ticked (${era.era})`, async () => {
    // AC-3
    const project = workProject([{ check: 'true', ticked: true }, { check: 'true' }]);
    await withServer(era, { cwd: project }, async (client) => {
      assert.equal((await callOk(client, 'claim_task', { spec: '001' })).data.task, 'T2');
    });
    const finished = workProject([{ check: 'true', ticked: true }]);
    await withServer(era, { cwd: finished }, async (client) => {
      const r = await callRefused(client, 'claim_task', { spec: '001' });
      assert.match(r.message, /^Could not claim the next task of 001: every task of 001 is ticked/);
      assert.ok(!r.text.includes('/jsdd:'), r.text);
    });
  });
}

test('of three sessions that claim a task at once, one gets it and the others learn who and when', async () => {
  // AC-4: two servers, and bin/jsdd used directly.
  const rounds = 20;
  const project = workProject(Array.from({ length: rounds }, () => ({ check: 'true', parallel: true })));
  const era = eras[1];
  await withServer(era, { cwd: project }, (one) =>
    withServer(era, { cwd: project }, async (two) => {
      for (let n = 1; n <= rounds; n++) {
        const task = `T${n}`;
        const viaServer = async (client: typeof one) => {
          const r = await client.callTool({ name: 'claim_task', arguments: { spec: '001', task } });
          return { refused: r.isError === true, data: (r.structuredContent as any)?.data, text: JSON.stringify(r.content) };
        };
        const results = await Promise.all([viaServer(one), viaServer(two), direct(project, task)]);
        const won = results.filter((r) => !r.refused);
        assert.equal(won.length, 1, `${task}: ${JSON.stringify(results)}`);
        assert.equal(won[0].data.outcome, 'claimed');
        const { owner, since } = won[0].data.claim;
        for (const lost of results.filter((r) => r.refused)) {
          assert.equal(lost.data.outcome, 'held_by_other', lost.text);
          assert.equal(lost.data.claim.owner, owner);
          assert.equal(lost.data.claim.since, since);
          assert.match(lost.text, /is claimed by .* since /);
        }
      }
      assert.equal(claims(project).length, rounds);
    }),
  );
});

/** Claim with the bundled bin/jsdd, as a session of its own, without blocking this process. */
function direct(project: string, task: string): Promise<{ refused: boolean; data: any; text: string }> {
  const bash = findBash(process.env, process.platform)!;
  return new Promise((resolve, reject) => {
    const child = spawn(bash, [jsddScript(join(repoRoot, 'kit')), 'claim', '001', task, '--json'], {
      cwd: project,
      env: { ...process.env, JSDD_SESSION_ID: 'direct' },
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    let out = '';
    child.stdout.on('data', (d: Buffer) => (out += d));
    child.on('error', reject);
    child.on('close', (code) => {
      const document = JSON.parse(out);
      resolve({ refused: code !== 0, data: document.data, text: document.errors.map((e: any) => e.message).join() });
    });
  });
}
