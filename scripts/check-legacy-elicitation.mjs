#!/usr/bin/env node
// The legacy elicitation check (DEC-16, specs/003-client-support): a client on the 2025-11-25
// revision completes a form elicitation round trip with a server on this project's SDK, through
// the SDK's legacy shim. Driven by MCP Inspector's mcpdo; each step fails the check on its own.
// Usage: node scripts/check-legacy-elicitation.mjs [--server <command> [args...]]
//        (default: node fixtures/elicit-server.ts)
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const INSPECTOR = '@modelcontextprotocol/inspector@2.19.0';
const REVISION = '2025-11-25';
const ANSWER = 'jsdd';
const i = process.argv.indexOf('--server');
const server = i > 0 ? process.argv.slice(i + 1) : [process.execPath, join('fixtures', 'elicit-server.ts')];
if (server.length === 0) {
  console.error('--server needs a command');
  process.exit(1);
}

const win = process.platform === 'win32';
const quote = (a) => (win && /[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);
// Unix socket paths are limited to about 104 bytes, and macOS's tmpdir is long: use /tmp there.
const daemonDir = mkdtempSync(join(win ? tmpdir() : '/tmp', 'mcpdo-'));
const env = { ...process.env, MCP_INSPECTOR_DAEMON_DIR: daemonDir, MCP_INSPECTOR_SECRET_STORE: 'memory' };
const conn = 'jsddfx';

function mcpdo(args) {
  const all = ['--yes', '-p', INSPECTOR, 'mcpdo', ...args];
  return spawnSync(win ? 'npx.cmd' : 'npx', win ? all.map(quote) : all, {
    cwd: root, env, encoding: 'utf8', shell: win, timeout: 120_000,
  });
}

function step(n, what, args) {
  const r = mcpdo([...args, '--format', 'json']);
  let out;
  try {
    out = JSON.parse(r.stdout);
  } catch {
    out = undefined;
  }
  if (r.status !== 0 || out === undefined) {
    throw new Error(`step ${n} (${what}) failed (exit ${r.status ?? r.error?.message}):\n${r.stdout}${r.stderr}`);
  }
  return out;
}

function expect(n, what, ok, got) {
  if (!ok) throw new Error(`step ${n} (${what}): unexpected result:\n${JSON.stringify(got, null, 2)}`);
}

let failed = false;
try {
  const c = mcpdo(['connect', `@${conn}`, '--era', 'legacy', '--elicit', 'form', '--', ...server]);
  if (c.status !== 0) throw new Error(`step 1 (connect) failed (exit ${c.status ?? c.error?.message}):\n${c.stdout}${c.stderr}`);

  const show = step(2, 'negotiated revision', [`@${conn}`, 'connections/show', conn]);
  expect(2, 'negotiated revision', show.protocolEra === 'legacy' && show.protocolVersion === REVISION, show);

  const call = step(3, 'tool call asks the client', [`@${conn}`, 'tools/call', 'ask']);
  const pending = call.elicitationPending;
  expect(3, 'tool call asks the client', pending?.mode === 'form' && pending?.origin === 'server-request' && pending?.elicitationId, call);

  const result = step(4, 'answer reaches the server', ['elicitation/respond', pending.elicitationId, `name:=${ANSWER}`]);
  const text = result?.content?.find((b) => b.type === 'text')?.text;
  expect(4, 'answer reaches the server', text === `hello ${ANSWER}`, result);

  console.log(`legacy elicitation round trip passed on ${REVISION}`);
} catch (e) {
  failed = true;
  console.error(`legacy elicitation check failed: ${e.message}`);
} finally {
  mcpdo(['disconnect', conn]);
  mcpdo(['daemon', 'stop']);
  rmSync(daemonDir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
