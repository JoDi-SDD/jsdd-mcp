// release_claim, and claims shared with bin/jsdd used directly (FR-WORK-02, FR-WORK-07; spec 008 AC-6, AC-14).
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cleanup, tempDir } from './helpers/package-copy.ts';
import { callOk, callRefused, claims, eras, jsdd, withServer, workProject } from './helpers/project.ts';

after(cleanup);

function git(cwd: string, ...args: string[]): void {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
}

const TASKS = [{ check: 'true', parallel: true }, { check: 'true', parallel: true }];

for (const era of eras) {
  for (const mode of ['local', 'remote'] as const) {
    test(`claims and releases are shared with bin/jsdd, both ways, in ${mode} mode (${era.era})`, async () => {
      // AC-6
      const project = workProject(TASKS);
      if (mode === 'remote') {
        const remote = tempDir('jsdd-remote-');
        git(remote, 'init', '--quiet', '--bare');
        git(project, 'remote', 'add', 'origin', remote);
        git(project, 'config', 'jsdd.claims', 'remote');
      }
      await withServer(era, { cwd: project }, async (client) => {
        const taskClaims = async () => (await callOk(client, 'get_status')).data.specs[0].task_claims.map((c: any) => [c.task, c.owner]);
        const claimed = await callOk(client, 'claim_task', { spec: '001', task: 'T1' });
        assert.equal(claimed.data.mode, mode);
        assert.deepEqual(claims(project).map((c) => c.task), ['T1']);
        await callOk(client, 'release_claim', { spec: '001', task: 'T1' });
        assert.deepEqual(claims(project), []);

        jsdd(project, 'direct', 'claim', '001', 'T2');
        assert.deepEqual(await taskClaims(), [['T2', 'direct']]);
        assert.equal((await callRefused(client, 'claim_task', { spec: '001', task: 'T2' })).data.claim.owner, 'direct');
        jsdd(project, 'direct', 'release', '001', 'T2');
        assert.deepEqual(await taskClaims(), []);
        assert.equal((await callOk(client, 'claim_task', { spec: '001', task: 'T2' })).data.outcome, 'claimed');
      });
    });
  }

  test(`releases only a claim of its own session (${era.era})`, async () => {
    // AC-14
    const project = workProject(TASKS);
    jsdd(project, 'other', 'claim', '001', 'T2');
    await withServer(era, { cwd: project }, async (client) => {
      await callOk(client, 'claim_task', { spec: '001', task: 'T1' });
      assert.equal((await callOk(client, 'release_claim', { spec: '001', task: 'T1' })).data.outcome, 'released');
      jsdd(project, 'next', 'claim', '001', 'T1');

      const r = await callRefused(client, 'release_claim', { spec: '001', task: 'T2' });
      assert.match(r.message, /^Could not release 001 T2: 001 T2 is claimed by other since [^;]*$/);
      assert.equal(r.data.claim.owner, 'other');
      assert.ok(!r.text.includes('--force'), r.text);
      const forced = await client.callTool({ name: 'release_claim', arguments: { spec: '001', task: 'T2', force: true } });
      assert.equal(forced.isError, true, 'there is no force argument');
      assert.deepEqual(claims(project).map((c) => c.owner).sort(), ['next', 'other']);

      jsdd(project, 'other', 'release', '001', 'T2');
      assert.equal((await callOk(client, 'release_claim', { spec: '001', task: 'T2' })).data.outcome, 'no_claim');
    });
  });
}
