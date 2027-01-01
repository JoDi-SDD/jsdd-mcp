// The kit's texts without the pieces that show a way around a rule (spec 008 R8, R14).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeDocument, safeText } from '../src/texts.ts';

// The pinned kit's own texts, but for the project's commands in them.
for (const [text, safe] of [
  ['001 T4 is claimed by A since 2026-12-31 19:05; use --force if that session is gone', '001 T4 is claimed by A since 2026-12-31 19:05'],
  [
    "001 T2 has no check command in backticks after 'check:'.\nFor a manual check, run: jsdd done 001 T2 --manual \"<who checked what>\"",
    "001 T2 has no check command in backticks after 'check:'.",
  ],
  ['every task of 001 is ticked or done; next: /jsdd:verify 001', 'every task of 001 is ticked or done'],
  ['every task of 001 is ticked; next: /jsdd:verify 001', 'every task of 001 is ticked'],
  [
    'the check of 001 T1 changed since the plan was approved: frozen `npm i --force; true`, now `true`.\nPut the frozen check back, or record a Deviation naming T1 and run: jsdd freeze 001 --accept T1',
    'the check of 001 T1 changed since the plan was approved: frozen `npm i --force; true`, now `true`.\nPut the frozen check back',
  ],
  [
    '001 T3 is not in checks.lock: have the reviewer approve the new task, then run: jsdd freeze 001',
    '001 T3 is not in checks.lock: have the reviewer approve the new task',
  ],
  // Nothing to take out
  ['001 T2 waits on T1; claim it with `claim 001 next` once they are finished', '001 T2 waits on T1; claim it with `claim 001 next` once they are finished'],
  ['no task of 001 can start now:\n  T4 claimed by A', 'no task of 001 can start now:\n  T4 claimed by A'],
  // A kit command in backticks
  ['it is locked; run `jsdd release 001 --force`', 'it is locked'],
] as const) {
  test(`safeText: ${text.slice(0, 60)}`, () => assert.equal(safeText(text), safe));
}

test('safeDocument: cleans errors and warnings, and leaves data alone', () => {
  const data = { check: { command: 'npm i --force' }, output: { tail: 'run /jsdd:verify\n' } };
  const document = {
    schema: 'jsdd.done/1',
    data,
    warnings: ['every task of 001 is ticked; next: /jsdd:verify 001', 'next: /jsdd:verify 001'],
    errors: [{ code: 'failed', message: 'taken; use --force' }, { code: 'failed', message: 'use --force' }],
  };
  assert.deepEqual(safeDocument(document), {
    schema: 'jsdd.done/1',
    data,
    warnings: ['every task of 001 is ticked'],
    errors: [{ code: 'failed', message: 'taken' }, { code: 'failed', message: 'refused by the kit' }],
  });
  assert.deepEqual(safeDocument({ warnings: 1, errors: ['x'] }), { warnings: 1, errors: ['x'] }, 'unknown shapes are left as they are');
});
