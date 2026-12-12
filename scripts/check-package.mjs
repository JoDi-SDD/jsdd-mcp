#!/usr/bin/env node
// Pack the package, install it into a clean folder, and run the bundled bin/jsdd from the
// installed copy. Fails unless it reports the version in the pin.
// Usage: node scripts/check-package.mjs [--pin <file>]
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const i = process.argv.indexOf('--pin');
const pinFile = i > 0 ? resolve(process.argv[i + 1]) : join(root, 'kit-pin.json');
const expected = JSON.parse(readFileSync(pinFile, 'utf8')).version;
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', shell: process.platform === 'win32' && cmd === npm });
  if (r.status !== 0) {
    console.error(`${cmd} ${args.join(' ')} failed (${r.status ?? r.error?.message}):\n${r.stdout}${r.stderr}`);
    process.exit(1);
  }
  return r.stdout;
}

const work = mkdtempSync(join(tmpdir(), 'jsdd-mcp-pack-'));
try {
  run(npm, ['pack', '--silent', '--pack-destination', work], root);
  const tarball = readdirSync(work).find((f) => f.endsWith('.tgz'));
  if (!tarball) throw new Error('npm pack produced no tarball');
  const app = join(work, 'app');
  mkdirSync(app);
  writeFileSync(join(app, 'package.json'), '{"name":"check-package","private":true}\n');
  run(npm, ['install', '--silent', '--no-audit', '--no-fund', join(work, tarball)], app);
  const jsdd = join('node_modules', 'jsdd-mcp', 'kit', 'bin', 'jsdd');
  const out = JSON.parse(run('bash', [jsdd, 'version', '--json'], app));
  const actual = out?.data?.version;
  if (actual !== expected) {
    console.error(`installed bundle reports kit ${actual}, pin says ${expected}`);
    process.exit(1);
  }
  console.log(`installed package runs bundled bin/jsdd: kit ${actual}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
