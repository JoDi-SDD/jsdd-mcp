// tick_task: only a passing check ticks a task (FR-WORK-03; spec 008 AC-7 to AC-10, AC-12).
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup } from './helpers/package-copy.ts';
import { callOk, callRefused, claims, emptyRepo, eras, isTicked, jsdd, packageWithFakeKit, withServer, workProject } from './helpers/project.ts';

after(cleanup);

/** Write a Node.js script into the project, for a check to run. */
function script(project: string, name: string, body: string): void {
  writeFileSync(join(project, name), body);
}

for (const era of eras) {
  test(`a passing check ticks the task and marks its claim done (${era.era})`, async () => {
    // AC-7
    const project = workProject([{ check: 'node ok.mjs' }]);
    script(project, 'ok.mjs', "console.log('all good');");
    await withServer(era, { cwd: project }, async (client) => {
      await callOk(client, 'claim_task', { spec: '001', task: 'T1' });
      const r = await callOk(client, 'tick_task', { spec: '001', task: 'T1' });
      assert.equal(r.data.ticked, true);
      assert.equal(r.data.exit_code, 0);
      assert.match(r.data.output.tail, /all good/);
      assert.ok(!JSON.stringify(r).includes('/jsdd:'), 'the last tick names no slash command');
    });
    assert.ok(isTicked(project, 'T1'));
    assert.deepEqual(claims(project).map((c) => [c.task, c.done]), [['T1', true]]);
  });

  test(`refuses a task that is unclaimed, held by another, ticked, or whose check changed, without running it (${era.era})`, async () => {
    // AC-8
    const mark = { check: 'node mark.mjs', parallel: true };
    const project = workProject([mark, mark, { check: 'node --version', parallel: true }, mark]);
    script(project, 'mark.mjs', "import { writeFileSync } from 'node:fs'; writeFileSync('ran', '');");
    jsdd(project, 'other', 'claim', '001', 'T2');
    await withServer(era, { cwd: project }, async (client) => {
      const refused = async (task: string) => {
        const r = await callRefused(client, 'tick_task', { spec: '001', task });
        assert.ok(r.message.startsWith(`Could not tick 001 ${task}: `), r.message);
        return r;
      };
      assert.match((await refused('T1')).message, /claim 001 T1 first/);
      assert.match((await refused('T2')).message, /claim/);
      await callOk(client, 'claim_task', { spec: '001', task: 'T3' });
      await callOk(client, 'tick_task', { spec: '001', task: 'T3' });
      assert.match((await refused('T3')).message, /already ticked/);

      jsdd(project, 'person', 'freeze', '001');
      await callOk(client, 'claim_task', { spec: '001', task: 'T4' });
      const file = join(project, 'specs', '001-work', 'tasks.md');
      const text = readFileSync(file, 'utf8');
      const at = text.lastIndexOf('node mark.mjs');
      writeFileSync(file, `${text.slice(0, at)}node mark.mjs --force${text.slice(at + 'node mark.mjs'.length)}`);
      const changed = await refused('T4');
      assert.match(changed.message, /changed since the plan was approved/);
      assert.match(changed.message, /Put the frozen check back/);
      assert.ok(!/jsdd freeze|--accept/.test(changed.text), changed.text);
    });
    assert.ok(!existsSync(join(project, 'ran')), 'no check ran');
    assert.deepEqual(['T1', 'T2', 'T3', 'T4'].map((t) => isTicked(project, t)), [false, false, true, false]);
  });

  test(`a failing check returns its exit code and output, and leaves the task claimed (${era.era})`, async () => {
    // AC-9
    const project = workProject([{ check: 'node fail.mjs', parallel: true }, { check: 'node long.mjs', parallel: true }]);
    script(project, 'fail.mjs', "console.log('to stdout'); console.error('to stderr, run /jsdd:x --force'); process.exitCode = 3;");
    script(project, 'long.mjs', "for (let i = 1; i <= 1000; i++) console.log('line ' + i); process.exitCode = 1;");
    await withServer(era, { cwd: project }, async (client) => {
      await callOk(client, 'claim_task', { spec: '001', task: 'T1' });
      const r = await callRefused(client, 'tick_task', { spec: '001', task: 'T1' });
      assert.match(r.message, /^Could not tick 001 T1: check failed \(exit 3\)/);
      assert.equal(r.data.ticked, false);
      assert.equal(r.data.exit_code, 3);
      assert.match(r.data.output.tail, /to stdout/);
      assert.match(r.data.output.tail, /to stderr, run \/jsdd:x --force/, "the check's own output is left as it is");
      assert.equal(r.data.output.truncated, false);

      await callOk(client, 'claim_task', { spec: '001', task: 'T2' });
      const { output } = (await callRefused(client, 'tick_task', { spec: '001', task: 'T2' })).data;
      assert.equal(output.truncated, true);
      assert.equal(output.lines, 1000);
      assert.match(output.tail, /line 1000\s*$/);
      assert.ok(!output.tail.includes('line 1\n'));
    });
    assert.deepEqual([isTicked(project, 'T1'), isTicked(project, 'T2')], [false, false]);
    assert.deepEqual(claims(project).map((c) => c.done), [false, false]);
  });

  test(`a manual check, or none, needs a person, and nothing says how to tick it (${era.era})`, async () => {
    // AC-10
    const project = workProject([{ manual: 'look at it', parallel: true }, { parallel: true }]);
    await withServer(era, { cwd: project }, async (client) => {
      for (const task of ['T1', 'T2']) {
        await callOk(client, 'claim_task', { spec: '001', task });
        const r = await callRefused(client, 'tick_task', { spec: '001', task });
        assert.match(r.message, /a person must check this task and tick it/);
        assert.ok(!/--manual|jsdd done/.test(r.text), r.text);
        for (const extra of [{ note: 'done' }, { manual: 'done' }]) {
          const noted = await client.callTool({ name: 'tick_task', arguments: { spec: '001', task, ...extra } });
          assert.equal(noted.isError, true, 'there is no argument for a note');
        }
        assert.ok(!isTicked(project, task));
      }
    });
  });

  test(`a bad time limit doesn't stop the server, but no check runs (${era.era})`, async () => {
    // AC-12
    for (const value of ['abc', '0', '-1']) {
      const project = workProject([{ check: 'node mark.mjs' }]);
      script(project, 'mark.mjs', "import { writeFileSync } from 'node:fs'; writeFileSync('ran', '');");
      await withServer(era, { cwd: project, env: { JSDD_MCP_CHECK_TIMEOUT_SECONDS: value } }, async (client) => {
        await callOk(client, 'claim_task', { spec: '001', task: 'T1' });
        const r = await callRefused(client, 'tick_task', { spec: '001', task: 'T1' });
        assert.match(r.message, /JSDD_MCP_CHECK_TIMEOUT_SECONDS/);
      });
      assert.ok(!existsSync(join(project, 'ran')));
      assert.ok(!isTicked(project, 'T1'));
    }
  });

  test(`a task that a stop left ticked with its claim open is repaired by the next tick_task (${era.era})`, async () => {
    // AC-11: a check can pass just before it is stopped.
    const project = workProject([{ check: 'node mark.mjs' }]);
    script(project, 'mark.mjs', "import { writeFileSync } from 'node:fs'; writeFileSync('ran', '');");
    await withServer(era, { cwd: project }, async (client) => {
      await callOk(client, 'claim_task', { spec: '001', task: 'T1' });
      const file = join(project, 'specs', '001-work', 'tasks.md');
      writeFileSync(file, readFileSync(file, 'utf8').replace('- [ ] **T1**', '- [x] **T1**'));
      const r = await callOk(client, 'tick_task', { spec: '001', task: 'T1' });
      assert.equal(r.data.already_ticked, true);
    });
    assert.deepEqual(claims(project).map((c) => c.done), [true]);
    assert.ok(!existsSync(join(project, 'ran')), 'the check did not run again');
  });

  test(`a tick whose claim couldn't be marked done says so, and not that it failed (${era.era})`, async () => {
    const data = { spec: '001', item: 'T1', ticked: true, check: { kind: 'command', command: 'true' }, exit_code: 0 };
    const answer = JSON.stringify({ schema: 'jsdd.done/1', ok: false, exit: 7, data, warnings: [], errors: [{ message: 'no remote' }] });
    await withServer(era, { cwd: emptyRepo(), root: packageWithFakeKit(`echo '${answer}'; exit 7`) }, async (client) => {
      const r = await callRefused(client, 'tick_task', { spec: '001', task: 'T1' });
      assert.equal(r.message, "001 T1 is ticked, but its claim isn't marked done yet: call tick_task again (no remote)");
    });
  });
}
