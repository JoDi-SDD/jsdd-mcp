#!/usr/bin/env node
// R8: package.json engines and the CI test matrix must list exactly the Node.js LTS lines
// still under upstream maintenance today, read from Node's own release schedule.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SCHEDULE = 'https://raw.githubusercontent.com/nodejs/Release/main/schedule.json';
const today = new Date().toISOString().slice(0, 10);

const res = await fetch(SCHEDULE);
if (!res.ok) {
  console.error(`could not read ${SCHEDULE}: HTTP ${res.status}`);
  process.exit(1);
}
const schedule = await res.json();
const lts = Object.entries(schedule)
  .filter(([, l]) => l.lts && l.lts <= today && l.end > today)
  .map(([v]) => Number(v.replace(/^v/, '')))
  .sort((a, b) => a - b);

const engines = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).engines?.node ?? '';
const engineLines = [...engines.matchAll(/\^(\d+)\./g)].map((m) => Number(m[1])).sort((a, b) => a - b);

const ci = readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8');
const matrix = ci.match(/^\s*node:\s*\[([^\]]*)\]/m);
const ciLines = matrix ? matrix[1].split(',').map((s) => Number(s.trim())).sort((a, b) => a - b) : [];

const want = lts.join(', ');
const problems = [];
if (engineLines.join(', ') !== want) problems.push(`package.json engines lists ${engineLines.join(', ') || 'nothing'}; maintained LTS lines are ${want}`);
if (ciLines.join(', ') !== want) problems.push(`CI test matrix lists ${ciLines.join(', ') || 'nothing'}; maintained LTS lines are ${want}`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`engines and CI match the maintained LTS lines on ${today}: ${want}`);
