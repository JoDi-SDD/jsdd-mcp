#!/usr/bin/env node
// Fetch the kit release named in kit-pin.json, verify its sha256, and unpack it into kit/.
// Usage: node scripts/fetch-kit.mjs [--pin <file>] [--out <dir>]
// On any failure no bundle is left in place, not even one from an earlier pin.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i > 0 && process.argv[i + 1] ? resolve(process.argv[i + 1]) : fallback;
}

const pinFile = arg('--pin', join(root, 'kit-pin.json'));
const out = arg('--out', join(root, 'kit'));
const tmp = `${out}.tmp`;
const stamp = join(out, '.pin-sha256');

function fail(message) {
  rmSync(tmp, { recursive: true, force: true });
  rmSync(out, { recursive: true, force: true });
  console.error(message);
  process.exit(1);
}

const pin = JSON.parse(readFileSync(pinFile, 'utf8'));
if (!pin.url || !/^[0-9a-f]{64}$/.test(pin.sha256 ?? '')) fail(`kit pin ${pinFile} needs a url and a sha256`);

if (existsSync(stamp) && readFileSync(stamp, 'utf8').trim() === pin.sha256) {
  console.error(`kit ${pin.version ?? ''} already in place`);
  process.exit(0);
}

let body;
try {
  const res = await fetch(pin.url);
  if (!res.ok) fail(`kit download failed: ${pin.url}: HTTP ${res.status}`);
  body = Buffer.from(await res.arrayBuffer());
} catch (e) {
  fail(`kit download failed: ${pin.url}: ${e.cause?.message ?? e.message}`);
}

const actual = createHash('sha256').update(body).digest('hex');
if (actual !== pin.sha256) fail(`kit checksum mismatch: expected ${pin.sha256}, got ${actual}`);

rmSync(tmp, { recursive: true, force: true });
mkdirSync(tmp, { recursive: true });
const archive = basename(pin.url).replace(/[^\w.-]/g, '_') || 'kit.tar.gz';
writeFileSync(join(tmp, archive), body);
// Relative archive path and cwd: GNU tar in Git Bash reads "C:\..." as a remote host.
const tar = spawnSync('tar', ['-xzf', archive], { cwd: tmp, encoding: 'utf8' });
if (tar.status !== 0) fail(`kit unpack failed: ${tar.stderr || tar.error?.message}`);
rmSync(join(tmp, archive));
writeFileSync(join(tmp, '.pin-sha256'), `${pin.sha256}\n`);
rmSync(out, { recursive: true, force: true });
renameSync(tmp, out);
console.error(`kit ${pin.version ?? ''} unpacked into ${out}`);
