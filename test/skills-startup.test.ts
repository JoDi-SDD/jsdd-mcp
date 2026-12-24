// A bundled skill that can't be served stops the server at startup (R7, AC-6, AC-8), on a copy
// of the built package. No case is skipped on any platform.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { cleanup, copyPackage, initialize, startServer } from './helpers/package-copy.ts';

after(cleanup);

test('refuses to start when a skill folder holds a symlink to a file outside it (AC-6)', async () => {
  const dir = copyPackage();
  const target = join(dir, 'kit-pin.json');
  symlinkSync(target, join(dir, 'kit', 'skills', 'verify', 'references', 'leak.md'), 'file');
  const r = await startServer(dir, initialize);
  assert.equal(r.code, 1, r.stderr);
  assert.equal(r.stdout, '', 'answered nothing on stdout');
  assert.match(r.stderr, /can't be served/);
  assert.match(r.stderr, /verify[\\/]references[\\/]leak\.md/);
  assert.ok(!r.stdout.includes(readFileSync(target, 'utf8').trim()), 'no linked bytes on stdout');
});

test('refuses to start when a SKILL.md has no name (AC-8)', async () => {
  const dir = copyPackage();
  const file = join(dir, 'kit', 'skills', 'plan', 'SKILL.md');
  const text = readFileSync(file, 'utf8');
  const without = text.replace(/^name:.*\r?\n/m, '');
  assert.notEqual(without, text, 'the name line was removed');
  writeFileSync(file, without);
  const r = await startServer(dir, initialize);
  assert.equal(r.code, 1, r.stderr);
  assert.equal(r.stdout, '', 'answered nothing on stdout');
  assert.match(r.stderr, /can't be served/);
  assert.match(r.stderr, /plan[\\/]SKILL\.md/);
});

// The SDK ignores a folder without a SKILL.md, so the server itself has to notice these.
const planSkill = (dir: string, file = 'SKILL.md') => join(dir, 'kit', 'skills', 'plan', file);
const unserved: Array<{ what: string; breakIt: (dir: string) => void; names: RegExp }> = [
  { what: 'a skill folder has no SKILL.md', breakIt: (dir) => rmSync(planSkill(dir)), names: /\bplan: no SKILL\.md/ },
  {
    what: "a skill's SKILL.md has another name",
    breakIt: (dir) => renameSync(planSkill(dir), planSkill(dir, 'skill.txt')),
    names: /\bplan: no SKILL\.md/,
  },
  {
    what: 'the skills folder is empty',
    breakIt: (dir) => {
      rmSync(join(dir, 'kit', 'skills'), { recursive: true });
      mkdirSync(join(dir, 'kit', 'skills'));
    },
    names: /no skills found in the bundled kit/,
  },
];

for (const { what, breakIt, names } of unserved) {
  test(`refuses to start when ${what} (R7)`, async () => {
    const dir = copyPackage();
    breakIt(dir);
    const r = await startServer(dir, initialize);
    assert.equal(r.code, 1, r.stderr);
    assert.equal(r.stdout, '', 'answered nothing on stdout');
    assert.match(r.stderr, /can't be served/);
    assert.match(r.stderr, names);
  });
}

test('refuses to start on a symlink directly under skills/, without calling it skipped (R7)', async () => {
  const dir = copyPackage();
  symlinkSync(join(dir, 'kit-pin.json'), join(dir, 'kit', 'skills', 'leak'), 'file');
  const r = await startServer(dir, initialize);
  assert.equal(r.code, 1, r.stderr);
  assert.equal(r.stdout, '', 'answered nothing on stdout');
  assert.match(r.stderr, /can't be served/);
  assert.match(r.stderr, /\bleak\b/);
  assert.doesNotMatch(r.stderr, /skipped/);
});
