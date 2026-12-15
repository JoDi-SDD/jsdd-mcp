// The kit adapter: the only module that finds or runs the bundled kit's bin/jsdd.
// Tools never spawn bin/jsdd themselves (constitution, architecture checklist).
import { spawnSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** The installed package's root: the folder above the compiled dist/. */
export function packageRoot(): string {
  return path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
}

/** The bundled kit, inside this package. Never a kit found on PATH or in the working folder. */
export function kitRoot(root = packageRoot()): string {
  return path.join(root, 'kit');
}

const BUNDLE: ReadonlyArray<{ name: string; kind: 'dir' | 'file' }> = [
  { name: 'skills/', kind: 'dir' },
  { name: 'bin/jsdd', kind: 'file' },
  { name: 'templates/', kind: 'dir' },
  { name: 'starters/', kind: 'dir' },
];

function kindOf(p: string): 'dir' | 'file' | undefined {
  try {
    const s = statSync(p);
    return s.isDirectory() ? 'dir' : s.isFile() ? 'file' : undefined;
  } catch {
    return undefined;
  }
}

/** Which of the four bundle items are missing (or the wrong kind) under `kit`. */
export function missingBundleItems(kit: string): string[] {
  return BUNDLE.filter((b) => kindOf(path.join(kit, b.name)) !== b.kind).map((b) => b.name);
}

function isFileOnDisk(p: string): boolean {
  return kindOf(p) === 'file';
}

/**
 * Find a bash to run bin/jsdd with. On macOS and Linux: the first `bash` on PATH. On Windows:
 * the first `bash.exe` on the path that is not the WSL launcher (System32, WindowsApps), else
 * Git Bash next to `git.exe`, since a default Git for Windows install puts only Git\cmd on the path.
 */
export function findBash(
  env: NodeJS.ProcessEnv,
  platform: NodeJS.Platform,
  isFile: (p: string) => boolean = isFileOnDisk,
): string | undefined {
  const win = platform === 'win32';
  const p = win ? path.win32 : path.posix;
  const raw = win ? (env.Path ?? env.PATH ?? env.path ?? '') : (env.PATH ?? '');
  const dirs = raw.split(win ? ';' : ':').filter(Boolean);
  if (!win) return dirs.map((d) => p.join(d, 'bash')).find(isFile);
  const wsl = (d: string) => /\\(system32|windowsapps)(\\|$)/i.test(d.replace(/\//g, '\\'));
  const onPath = dirs.filter((d) => !wsl(d)).map((d) => p.join(d, 'bash.exe')).find(isFile);
  if (onPath) return onPath;
  for (const d of dirs) {
    if (isFile(p.join(d, 'git.exe'))) {
      const bash = p.join(d, '..', 'bin', 'bash.exe');
      if (isFile(bash)) return bash;
    }
  }
  return undefined;
}

/** bin/jsdd's path as bash should get it: forward slashes, so the script's `${0%/*}` finds its folder. */
export function jsddScript(kit: string): string {
  return path.join(kit, 'bin', 'jsdd').replace(/\\/g, '/');
}

export interface JsddRun {
  status: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

const TIMEOUT_MS = 30_000;

/** Run the bundled bin/jsdd. Its stdout is captured, so nothing reaches the server's own stdout. */
export function runJsdd(bash: string, kit: string, args: string[]): JsddRun {
  const r = spawnSync(bash, [jsddScript(kit), ...args], { encoding: 'utf8', timeout: TIMEOUT_MS });
  const timedOut = (r.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT';
  return {
    status: r.status,
    stdout: r.stdout ?? '',
    stderr: (r.stderr ?? '') || (r.error && !timedOut ? r.error.message : ''),
    timedOut,
  };
}

/** The kit version this package was built for: the one in kit-pin.json (DEC-14). */
export function pinnedVersion(root = packageRoot()): string {
  return (JSON.parse(readFileSync(path.join(root, 'kit-pin.json'), 'utf8')) as { version: string }).version;
}

export interface KitFacts {
  kit: string;
  missing: string[];
  bash?: string;
  run?: JsddRun;
  pinned?: string;
}

export type KitCheck = { ok: true; version: string } | { ok: false; message: string };

const REINSTALL = 'Reinstall jsdd-mcp, or rebuild it with npm run build.';
const TAIL_LINES = 20;

function tail(text: string): string {
  return text.replace(/\r/g, '').trimEnd().split('\n').slice(-TAIL_LINES).join('\n');
}

function reportedVersion(stdout: string): string | undefined {
  try {
    const v = (JSON.parse(stdout) as { data?: { version?: unknown } })?.data?.version;
    return typeof v === 'string' && v ? v : undefined;
  } catch {
    return undefined;
  }
}

/** Decide the startup check from what was found. Pure, so every message is unit-tested. */
export function evaluateKit(f: KitFacts): KitCheck {
  if (f.missing.length) {
    return { ok: false, message: `jsdd-mcp: the bundled kit is incomplete: missing ${f.missing.join(', ')} in ${f.kit}. ${REINSTALL}` };
  }
  if (!f.bash) {
    return {
      ok: false,
      message: 'jsdd-mcp: bash is required to run the bundled kit, and none was found on PATH. On Windows, install Git for Windows (Git Bash).',
    };
  }
  const run = f.run;
  const version = run && run.status === 0 && !run.timedOut ? reportedVersion(run.stdout) : undefined;
  if (!run || !version) {
    const why = !run ? 'did not run' : run.timedOut ? 'timed out' : run.status !== 0 ? `exit ${run.status}` : 'gave no version';
    const out = run ? tail(run.stderr || run.stdout) : '';
    return { ok: false, message: `jsdd-mcp: could not read the bundled kit version (bin/jsdd version --json ${why})${out ? `:\n${out}` : '.'}` };
  }
  if (version !== f.pinned) {
    return { ok: false, message: `jsdd-mcp: the bundled kit is version ${version}, but this jsdd-mcp was built for kit ${f.pinned}. ${REINSTALL}` };
  }
  return { ok: true, version };
}

/** The startup check (FR-KIT-02): gather the facts in order, stopping at the first failure. */
export function checkKit(root = packageRoot()): KitCheck {
  const kit = kitRoot(root);
  const missing = missingBundleItems(kit);
  if (missing.length) return evaluateKit({ kit, missing });
  const bash = findBash(process.env, process.platform);
  if (!bash) return evaluateKit({ kit, missing });
  const run = runJsdd(bash, kit, ['version', '--json']);
  return evaluateKit({ kit, missing, bash, run, pinned: pinnedVersion(root) });
}
