// Copy the built package (dist/, package.json, kit-pin.json, kit/) into a temp folder, so a test
// can break one thing in the copy and start the copied server. The copy links the repository's
// node_modules (a junction on Windows, which needs no admin rights).
import { spawn } from 'node:child_process';
import { chmodSync, cpSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const repoRoot = join(import.meta.dirname, '..', '..');

export function copyPackage(): string {
  const dir = mkdtempSync(join(tmpdir(), 'jsdd-mcp-copy-'));
  for (const item of ['dist', 'package.json', 'kit-pin.json', 'kit']) {
    cpSync(join(repoRoot, item), join(dir, item), { recursive: true });
  }
  symlinkSync(join(repoRoot, 'node_modules'), join(dir, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  return dir;
}

/** Write a bash script in place of `file` (used for fake bin/jsdd scripts). */
export function writeScript(file: string, body: string): void {
  writeFileSync(file, `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(file, 0o755);
}

export interface StartResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

/**
 * Start `<dir>/dist/server.js`, send one request line, and wait for the server to exit or to
 * write its first stdout line. If it answered, close stdin and wait for it to exit.
 */
export function startServer(
  dir: string,
  request: object,
  options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<StartResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [join(dir, 'dist', 'server.js')], {
      cwd: options.cwd ?? dir,
      env: options.env ?? process.env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`server neither answered nor exited in time\nstderr: ${stderr}`));
    }, 30_000);
    child.stdout.on('data', (d: Buffer) => {
      stdout += d;
      if (stdout.includes('\n')) child.stdin.end();
    });
    child.stderr.on('data', (d: Buffer) => (stderr += d));
    child.on('error', reject);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
    // The server may exit before reading stdin; ignore the broken pipe.
    child.stdin.on('error', () => {});
    child.stdin.write(`${JSON.stringify(request)}\n`);
  });
}

export const initialize = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '0.0.0' } },
};

export const discover = { jsonrpc: '2.0', id: 1, method: 'server/discover', params: {} };

/** A copy of the environment with PATH replaced, whatever its case on this platform. */
export function envWithPath(path: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(process.env)) if (k.toUpperCase() !== 'PATH') env[k] = v;
  env.PATH = path;
  return env;
}
