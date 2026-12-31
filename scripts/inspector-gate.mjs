#!/usr/bin/env node
// The Inspector gate (DEC-16): run MCP Inspector's `tools/list --strict`, its skill verifier
// (`skills/list --verify --require-digests`) and a `tools/call` of each tool against the server on
// both protocol eras, legacy (2025-era initialize) and modern (2026-07-28). The server starts in this
// repository, which is a kit project, so the tools have a project to report on. Any non-zero exit
// (Inspector gives one when a tool returns an error) fails, naming the era, the method and the tool.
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
  ['tools/call', '--tool-name', 'get_status'],
  ['tools/call', '--tool-name', 'get_coverage'],
];

for (const era of ['legacy', 'modern']) {
  for (const [method, ...flags] of steps) {
    const step = method === 'tools/call' ? `${method} ${flags[1]}` : method;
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
      console.error(`inspector gate failed on the ${era} era: ${step} (exit ${r.status ?? r.error?.message})`);
      process.exit(1);
    }
    console.error(`inspector gate passed on the ${era} era: ${step}`);
  }
}
