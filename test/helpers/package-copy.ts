// Copy the built package (dist/, package.json, kit-pin.json, kit/) into a temp folder, so a test
// can break one thing in the copy and start the copied server. The copy links the repository's
// node_modules (a junction on Windows, which needs no admin rights). Every folder made here is
// listed, and cleanup() removes them all: call it from an after() hook.
import { spawn } from 'node:child_process';
import { chmodSync, cpSync, lstatSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const repoRoot = join(import.meta.dirname, '..', '..');

const made: Array<{ dir: string; link?: string }> = [];

/** Make a temp folder that cleanup() removes. */
export function tempDir(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  made.push({ dir });
  return dir;
}

export function copyPackage(): string {
  const dir = mkdtempSync(join(tmpdir(), 'jsdd-mcp-copy-'));
  made.push({ dir, link: join(dir, 'node_modules') }); // listed first, so a copy that fails partway is removed too
  for (const item of ['dist', 'package.json', 'kit-pin.json', 'kit']) {
    cpSync(join(repoRoot, item), join(dir, item), { recursive: true });
  }
  symlinkSync(join(repoRoot, 'node_modules'), join(dir, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
  return dir;
}

/**
 * Remove every folder this helper made. A copy's node_modules link is unlinked first, so the
 * repository's own node_modules is never followed or touched. A folder that still can't be
 * removed (a Windows handle still closing) is reported on stderr, not thrown.
 */
export function cleanup(): void {
  for (const { dir, link } of made.splice(0)) {
    try {
      if (link && lstatSync(link).isSymbolicLink()) unlinkSync(link); // junctions report as symlinks too
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') process.stderr.write(`cleanup: could not unlink ${link}: ${(e as Error).message}\n`);
    }
    try {
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch (e) {
      process.stderr.write(`cleanup: could not remove ${dir}: ${(e as Error).message}\n`);
    }
  }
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
