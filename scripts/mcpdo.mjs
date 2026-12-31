// Run MCP Inspector's mcpdo, which keeps one connection open over several commands. Shared by the
// checks that need one session: check-legacy-elicitation.mjs and check-work-tools.mjs.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const INSPECTOR = '@modelcontextprotocol/inspector@2.19.0';
const win = process.platform === 'win32';
const quote = (a) => (win && /[\s"]/.test(a) ? `"${a.replace(/"/g, '\\"')}"` : a);

/** The server command after --server, or else the given default. */
export function serverCommand(fallback) {
  const i = process.argv.indexOf('--server');
  const server = i > 0 ? process.argv.slice(i + 1) : fallback;
  if (server.length === 0) {
    console.error('--server needs a command');
    process.exit(1);
  }
  return server;
}

/** Start an mcpdo daemon of its own. Call stop() at the end, whatever happened. */
export function startMcpdo() {
  // Unix socket paths are limited to about 104 bytes, and macOS's tmpdir is long: use /tmp there.
  const daemonDir = mkdtempSync(join(win ? tmpdir() : '/tmp', 'mcpdo-'));
  const env = { ...process.env, MCP_INSPECTOR_DAEMON_DIR: daemonDir, MCP_INSPECTOR_SECRET_STORE: 'memory' };
  const run = (args) => {
    const all = ['--yes', '-p', INSPECTOR, 'mcpdo', ...args];
    return spawnSync(win ? 'npx.cmd' : 'npx', win ? all.map(quote) : all, {
      cwd: root, env, encoding: 'utf8', shell: win, timeout: 120_000,
    });
  };
  const ended = (r) => `(exit ${r.status ?? r.error?.message}):\n${r.stdout}${r.stderr}`;
  return {
    connect(what, args) {
      const r = run(['connect', ...args]);
      if (r.status !== 0) throw new Error(`${what} failed ${ended(r)}`);
    },
    /** Run a command and return its JSON output. A failing one is an error, unless `mayFail`. */
    json(what, args, { mayFail = false } = {}) {
      const r = run([...args, '--format', 'json']);
      let out;
      try {
        out = JSON.parse(r.stdout);
      } catch {
        out = undefined;
      }
      if (out === undefined || (r.status !== 0 && !mayFail)) throw new Error(`${what} failed ${ended(r)}`);
      return out;
    },
    stop(...connections) {
      for (const c of connections) run(['disconnect', c]);
      run(['daemon', 'stop']);
      rmSync(daemonDir, { recursive: true, force: true });
    },
  };
}

export function expect(what, ok, got) {
  if (!ok) throw new Error(`${what}: unexpected result:\n${JSON.stringify(got, null, 2)}`);
}
