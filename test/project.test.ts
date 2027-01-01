// The time limit for checks, from the launch configuration (spec 008 R10, AC-12).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkLimit } from '../src/project.ts';

const limit = (value?: string) => checkLimit(value === undefined ? {} : { JSDD_MCP_CHECK_TIMEOUT_SECONDS: value });

test('checkLimit: 10 minutes unless the setting names another number of seconds', () => {
  assert.deepEqual(limit(), { ok: true, ms: 600_000 });
  assert.deepEqual(limit(' '), { ok: true, ms: 600_000 });
  assert.deepEqual(limit('120'), { ok: true, ms: 120_000 });
  assert.deepEqual(limit('0.5'), { ok: true, ms: 500 });
});

test('checkLimit: a number too large for a timer becomes the longest one, instead of firing at once', () => {
  assert.deepEqual(limit('99999999999'), { ok: true, ms: 2_147_483_000 });
});

for (const bad of ['abc', '0', '-1', '10m', 'Infinity']) {
  test(`checkLimit: refuses ${bad}, naming the setting and the value`, () => {
    const r = limit(bad);
    assert.ok(!r.ok);
    assert.match(r.message, /JSDD_MCP_CHECK_TIMEOUT_SECONDS/);
    assert.ok(r.message.includes(`"${bad}"`), r.message);
  });
}
