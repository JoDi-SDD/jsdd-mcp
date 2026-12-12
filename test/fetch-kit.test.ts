import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const script = join(import.meta.dirname, '..', 'scripts', 'fetch-kit.mjs');
const work = mkdtempSync(join(tmpdir(), 'fetch-kit-'));
let server: Server;
let base = '';
let requests = 0;
let tarball: Buffer;
let sha = '';

before(async () => {
  // A tiny kit-shaped tree, packed with the system tar, served from a local HTTP server.
  const tree = join(work, 'tree');
  for (const d of ['skills/demo', 'bin', 'templates', 'starters']) mkdirSync(join(tree, d), { recursive: true });
  writeFileSync(join(tree, 'bin', 'jsdd'), '#!/usr/bin/env bash\necho 0.0.0-test\n'); // kit-version-check: allow
  writeFileSync(join(tree, 'skills', 'demo', 'SKILL.md'), '---\nname: demo\ndescription: test\n---\n');
  writeFileSync(join(tree, 'templates', 'spec.md'), '# t\n');
  writeFileSync(join(tree, 'starters', 'PLAN.md'), '# p\n');
  execFileSync('tar', ['-czf', 'kit.tgz', '-C', 'tree', 'bin', 'skills', 'templates', 'starters'], { cwd: work });
  tarball = readFileSync(join(work, 'kit.tgz'));
  sha = createHash('sha256').update(tarball).digest('hex');
  server = createServer((req, res) => {
    requests++;
    if (req.url === '/kit.tgz') { res.writeHead(200); res.end(tarball); }
    else { res.writeHead(404); res.end('not found'); }
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
  const addr = server.address();
  if (addr === null || typeof addr === 'string') throw new Error('no port');
  base = `http://127.0.0.1:${addr.port}`;
});

after(() => { server.close(); });

function pin(name: string, fields: { url: string; sha256: string }): string {
  const p = join(work, `${name}.json`);
  writeFileSync(p, JSON.stringify({ version: '0.0.0-test', ...fields }));
  return p;
}

// Async on purpose: a blocking spawn would stall the HTTP server living in this same process.
function run(pinFile: string, out: string): Promise<{ status: number | null; stderr: string }> {
  return new Promise((done) => {
    const child = spawn(process.execPath, [script, '--pin', pinFile, '--out', out]);
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('close', (status) => done({ status, stderr }));
  });
}

function oldBundle(out: string) {
  mkdirSync(join(out, 'bin'), { recursive: true });
  writeFileSync(join(out, 'bin', 'jsdd'), 'old');
}

test('unpacks the bundle named by the pin', async () => {
  const out = join(work, 'good');
  const r = await run(pin('good', { url: `${base}/kit.tgz`, sha256: sha }), out);
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(readdirSync(out).filter((f) => !f.startsWith('.')).sort(), ['bin', 'skills', 'starters', 'templates']);
  assert.ok(existsSync(join(out, 'bin', 'jsdd')));
  assert.equal(readFileSync(join(out, '.pin-sha256'), 'utf8').trim(), sha);
  assert.ok(!existsSync(`${out}.tmp`));
});

test('makes no request when the bundle already matches the pin', async () => {
  const out = join(work, 'cached');
  const p = pin('cached', { url: `${base}/kit.tgz`, sha256: sha });
  assert.equal((await run(p, out)).status, 0);
  const before = requests;
  const r = await run(p, out);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(requests, before);
});

test('refuses a checksum mismatch and leaves no bundle, even an old one', async () => {
  const out = join(work, 'mismatch');
  oldBundle(out);
  const wrong = '0'.repeat(64);
  const r = await run(pin('mismatch', { url: `${base}/kit.tgz`, sha256: wrong }), out);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, new RegExp(wrong));
  assert.match(r.stderr, new RegExp(sha));
  assert.ok(!existsSync(out));
  assert.ok(!existsSync(`${out}.tmp`));
});

test('fails on an HTTP error, naming the URL and status, and leaves no bundle', async () => {
  const out = join(work, 'missing');
  oldBundle(out);
  const url = `${base}/nope.tgz`;
  const r = await run(pin('missing', { url, sha256: sha }), out);
  assert.notEqual(r.status, 0);
  assert.ok(r.stderr.includes(url), r.stderr);
  assert.match(r.stderr, /404/);
  assert.ok(!existsSync(out));
});
