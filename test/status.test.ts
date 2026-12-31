// get_status returns the bundled kit's own board (FR-STAT-01; AC-1 to AC-4), on both protocol eras.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup } from './helpers/package-copy.ts';
import { callOk, CLAIMER, eras, kitAnswer, makeProject, setStatus, withServer, type KitDocument } from './helpers/project.ts';

after(cleanup);

interface Step {
  id: string;
  action: { skill: string; spec: string } | null;
  next?: string;
  reason?: string;
}

function step(answer: KitDocument, id: string): Step {
  const found = (Object.values(answer.data.next) as Step[][]).flat().filter((e) => e.id === id);
  assert.equal(found.length, 1, `${id} is listed once`);
  return found[0];
}

for (const era of eras) {
  test(`returns the kit's board, less the next-step texts with a slash command (${era.era})`, async () => {
    const project = makeProject();
    // AC-1. The expected answer is written out here: the kit's, without three known texts.
    const expected = kitAnswer(project, 'status');
    assert.deepEqual(
      expected.data.specs.map((s: { id: string; status: string; valid: boolean }) => [s.id, s.status, s.valid]),
      [
        ['001', 'done', true],
        ['002', 'in-progress', true],
        ['003', 'draft', true],
        ['004', 'draft', true],
        ['005', 'draft', true],
        ['006', 'blocked', true],
        ['007', 'nonsense', false],
      ],
    );
    for (const [id, field] of [['002', 'next'], ['003', 'next'], ['006', 'reason']] as const) {
      assert.match(step(expected, id)[field]!, /\/jsdd:/, `the kit's ${field} for ${id} names a slash command`);
      delete step(expected, id)[field];
    }
    await withServer(era, { cwd: project }, async (client) => {
      const answer = await callOk(client, 'get_status');
      assert.deepEqual(answer, expected);

      // AC-4
      assert.deepEqual(step(answer, '003').action, { skill: 'plan', spec: '003' });
      assert.deepEqual(step(answer, '006').action, { skill: 'plan', spec: '006' });
      assert.match(step(answer, '004').next!, new RegExp(`^claimed by ${CLAIMER}`));
      assert.equal(step(answer, '005').reason, 'decide, then run /jsdd:specify 005');

      // AC-2
      setStatus(project, '003-ready', 'done');
      const later = await callOk(client, 'get_status');
      assert.equal(later.data.specs.find((s: { id: string }) => s.id === '003').status, 'done');
    });
  });

  test(`a claim of the session the server was started from is not the caller's (${era.era})`, async () => {
    // AC-3
    const project = makeProject();
    const env = { JSDD_SESSION_ID: CLAIMER, CLAUDE_CODE_SESSION_ID: CLAIMER };
    await withServer(era, { cwd: project, env }, async (client) => {
      const spec = (await callOk(client, 'get_status')).data.specs.find((s: { id: string }) => s.id === '004');
      assert.equal(spec.claim_detail.owner, CLAIMER);
      assert.match(spec.claim, new RegExp(`^by ${CLAIMER}`));
    });
  });
}
