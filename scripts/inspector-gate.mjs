#!/usr/bin/env node
// The Inspector gate (DEC-16): run MCP Inspector's `tools/list --strict` and its skill verifier
// (`skills/list --verify --require-digests`) against the server on both protocol eras, legacy
// (2025-era initialize) and modern (2026-07-28). Any non-zero exit fails, naming the era and method.
// Usage: node scripts/inspector-gate.mjs [--server <command> [args...]]   (default: node dist/server.js)
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const INSPECTOR = '@modelcontextprotocol/inspector@2.19.0';
const i = process.argv.indexOf('--server');
const server = i > 0 ? process.argv.slice(i + 1) : [process.execPath, join('dist', 'server.js')];
if (server.length === 0) {
  console.error('--server needs a command');
  process.exit(1);
}
const win = process.platform === 'win32';
const quote = (a) => (win && /[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);

const steps = [
  ['tools/list', '--strict'],
  ['skills/list', '--verify', '--require-digests'],
];

for (const era of ['legacy', 'modern']) {
  for (const [method, ...flags] of steps) {
    const args = [
      '--yes', INSPECTOR, '--cli', ...server,
      '--protocol-era', era, '--method', method, ...flags, '--connect-timeout', '60000',
    ];
    const r = spawnSync(win ? 'npx.cmd' : 'npx', win ? args.map(quote) : args, {
      cwd: root,
      stdio: 'inherit',
      shell: win,
      env: { ...process.env, MCP_INSPECTOR_SECRET_STORE: 'memory' },
    });
    if (r.status !== 0) {
      console.error(`inspector gate failed on the ${era} era: ${method} (exit ${r.status ?? r.error?.message})`);
      process.exit(1);
    }
    console.error(`inspector gate passed on the ${era} era: ${method}`);
  }
}
