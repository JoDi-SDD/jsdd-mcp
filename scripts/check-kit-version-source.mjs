#!/usr/bin/env node
// DEC-14: the kit version is stated only in kit-pin.json. Scan code, scripts, package metadata,
// and CI files for kit-shaped version references. A line may opt out with the marker
// "kit-version-check: allow" (used for obviously fake test versions).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const self = fileURLToPath(import.meta.url);
const roots = ['package.json', 'src', 'scripts', 'test', 'fixtures', '.github'];
const patterns = [
  /jsdd-core-v\d/, // the kit's release asset name
  /JoDi-SDD\/releases\/download\/v\d/, // the kit's release URL
  // a version on a line naming the kit ("kit" or "jsdd", but not "jsdd-mcp", this package)
  /(?<![\w-])(kit|jsdd)(?![\w-]).*\bv?\d+\.\d+\.\d+\b|\bv?\d+\.\d+\.\d+\b.*(?<![\w-])(kit|jsdd)(?![\w-])/i,
];

function* files(p) {
  if (!existsSync(p)) return;
  if (statSync(p).isDirectory()) for (const f of readdirSync(p)) yield* files(join(p, f));
  else yield p;
}

const hits = [];
for (const r of roots) {
  for (const f of files(join(root, r))) {
    if (f === self) continue;
    readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (line.includes('kit-version-check: allow')) return;
      if (patterns.some((re) => re.test(line))) hits.push(`${relative(root, f)}:${i + 1}: ${line.trim()}`);
    });
  }
}
if (hits.length) {
  console.error('kit version stated outside kit-pin.json (DEC-14):\n' + hits.join('\n'));
  process.exit(1);
}
console.log('kit version is stated only in kit-pin.json');
