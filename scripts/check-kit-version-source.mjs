#!/usr/bin/env node
// DEC-14: the kit version is stated only in kit-pin.json. Scan code, scripts, package metadata,
// and CI files for kit-shaped version references. A line may opt out with the marker
// "kit-version-check: allow" (used for obviously fake test versions).
// Usage: node scripts/check-kit-version-source.mjs [--root <dir>]
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const self = fileURLToPath(import.meta.url);
const i = process.argv.indexOf('--root');
const root = i > 0 && process.argv[i + 1] ? resolve(process.argv[i + 1]) : resolve(dirname(self), '..');
const roots = ['package.json', 'src', 'scripts', 'test', 'fixtures', '.github'];

// A line names the kit when it holds "kit" or "jsdd" (lower, Title or UPPER case) at the start
// of a word or after "_" (KIT_VERSION, PINNED_KIT_VERSION), or as a camelCase part after a
// lowercase letter (pinnedKitVersion), followed by anything but "-mcp" (this package) or
// "-version-check" (the opt-out marker). "toolkit" does not count.
const names = /(?:(?<![A-Za-z0-9-])(?:kit|Kit|KIT|jsdd|Jsdd|JSDD)|(?<=[a-z])(?:Kit|Jsdd))(?!-mcp)(?!-version-check)/;
const version = /\bv?\d+\.\d+\.\d+\b/;
const patterns = [
  /jsdd-core-v\d/, // the kit's release asset name
  /JoDi-SDD\/releases\/download\/v\d/, // the kit's release URL
];
const flagged = (line) => patterns.some((re) => re.test(line)) || (names.test(line) && version.test(line));

function* files(p) {
  if (!existsSync(p)) return;
  if (statSync(p).isDirectory()) for (const f of readdirSync(p)) yield* files(join(p, f));
  else yield p;
}

const hits = [];
for (const r of roots) {
  for (const f of files(join(root, r))) {
    if (f === self) continue;
    readFileSync(f, 'utf8').split('\n').forEach((line, n) => {
      if (line.includes('kit-version-check: allow')) return;
      if (flagged(line)) hits.push(`${relative(root, f)}:${n + 1}: ${line.trim()}`);
    });
  }
}
if (hits.length) {
  console.error('kit version stated outside kit-pin.json (DEC-14):\n' + hits.join('\n'));
  process.exit(1);
}
console.log('kit version is stated only in kit-pin.json');
