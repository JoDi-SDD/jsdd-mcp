// get_coverage returns the bundled kit's own coverage, with the kit's filters (FR-STAT-02; AC-5 to
// AC-7), on both protocol eras.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, tempDir } from './helpers/package-copy.ts';
import { callError, callOk, eras, kitAnswer, makeProject, packageWithFakeKit, withServer, type KitDocument } from './helpers/project.ts';

after(cleanup);

const ids = (answer: KitDocument) => answer.data.requirements.map((r: { id: string }) => r.id);

// Each filter alone and all four together: the tool's arguments, the kit's, and the rows expected.
const filters: Array<[string, Record<string, unknown>, string[], string[]]> = [
  ['no filters', {}, [], ['FR-ONE-01', 'FR-ONE-02', 'FR-ONE-03', 'FR-TWO-01', 'FR-TWO-02', 'FR-TWO-03', 'NFR-SEC-01']],
  ['an ID and a group', { requirements: ['FR-ONE-01', 'NFR-SEC'] }, ['FR-ONE-01', 'NFR-SEC'], ['FR-ONE-01', 'NFR-SEC-01']],
  ['a phase', { phase: 1 }, ['--phase', '1'], ['FR-ONE-01', 'FR-ONE-02', 'FR-ONE-03', 'NFR-SEC-01']],
  ['a priority', { priority: 'S' }, ['--priority', 'S'], ['FR-TWO-02']],
  ['without a spec', { without_spec: true }, ['--missing'], ['FR-ONE-03', 'FR-TWO-01', 'FR-TWO-02', 'FR-TWO-03', 'NFR-SEC-01']],
  [
    'all four',
    { requirements: ['FR-TWO-01'], phase: 1, priority: 'M', without_spec: true },
    ['--phase', '1', '--priority', 'M', '--missing', 'FR-TWO-01'],
    ['FR-ONE-03', 'FR-TWO-01', 'NFR-SEC-01'],
  ],
  ['filters that change nothing', { requirements: [], without_spec: false }, [], ['FR-ONE-01', 'FR-ONE-02', 'FR-ONE-03', 'FR-TWO-01', 'FR-TWO-02', 'FR-TWO-03', 'NFR-SEC-01']],
];

for (const era of eras) {
  test(`returns the kit's coverage for every filter (${era.era})`, async () => {
    const project = makeProject();
    await withServer(era, { cwd: project }, async (client) => {
      for (const [what, args, kitArgs, rows] of filters) {
        const answer = await callOk(client, 'get_coverage', args);
        assert.deepEqual(answer, kitAnswer(project, 'coverage', ...kitArgs), what);
        assert.deepEqual(ids(answer).sort(), rows, what);
      }
      const unknown = await callOk(client, 'get_coverage', { requirements: ['FR-NONE-01'] });
      assert.deepEqual(unknown, kitAnswer(project, 'coverage', 'FR-NONE-01'));
      assert.deepEqual(ids(unknown), []);
      assert.match(unknown.warnings.join('\n'), /no requirements in scope/);
    });
  });

  test(`refuses a filter value the kit doesn't define, without running the kit (${era.era})`, async () => {
    // AC-7. The marker file would show that the kit ran for the call.
    const root = packageWithFakeKit('touch ran');
    const project = tempDir('jsdd-project-');
    await withServer(era, { cwd: project, root }, async (client) => {
      for (const [args, filter] of [
        [{ priority: 'Z' }, 'priority'],
        [{ phase: 'x' }, 'phase'],
        [{ phase: -1 }, 'phase'],
        [{ phase: 1.5 }, 'phase'],
        [{ requirements: ['--write'] }, 'requirements'],
        [{ requirements: ['FR-ONE-01', 'fr one'] }, 'requirements'],
        [{ without_spec: 'yes' }, 'without_spec'],
        [{ priorty: 'M' }, 'must NOT have additional properties'], // the SDK doesn't name it
      ] as const) {
        assert.match(await callError(client, 'get_coverage', args), new RegExp(filter), JSON.stringify(args));
      }
      assert.equal(existsSync(join(project, 'ran')), false, 'the kit was not run');
      await callError(client, 'get_coverage'); // proves the marker works
      assert.equal(existsSync(join(project, 'ran')), true);
    });
  });
}
