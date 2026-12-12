#!/usr/bin/env node
// Check that the kit/ built from kit-pin.json holds the bundle (skills/, bin/jsdd, templates/,
// starters/), matches the pin, and is ignored by git.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const kit = join(root, 'kit');
const pin = JSON.parse(readFileSync(join(root, 'kit-pin.json'), 'utf8'));
const problems = [];

for (const d of ['skills', 'templates', 'starters']) {
  if (!existsSync(join(kit, d)) || !statSync(join(kit, d)).isDirectory()) problems.push(`kit/${d}/ is missing`);
}
if (!existsSync(join(kit, 'bin', 'jsdd'))) problems.push('kit/bin/jsdd is missing');
const stamp = join(kit, '.pin-sha256');
if (!existsSync(stamp) || readFileSync(stamp, 'utf8').trim() !== pin.sha256) {
  problems.push(`kit/ was not built from the pinned tarball (sha256 ${pin.sha256})`);
}
const ignored = spawnSync('git', ['check-ignore', '-q', 'kit'], { cwd: root });
if (ignored.status !== 0) problems.push('kit/ is not ignored by git');

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`kit/ holds the bundle of kit ${pin.version}`);
