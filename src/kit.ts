// The kit adapter: the only module that finds or runs the bundled kit's bin/jsdd.
// Tools never spawn bin/jsdd themselves (constitution, architecture checklist).
import { spawn, spawnSync, type ChildProcessByStdio } from 'node:child_process';
import type { EventEmitter } from 'node:events';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { CHECK_TIMEOUT, type CheckLimit } from './project.ts';
import { safeDocument, safeText } from './texts.ts';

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
  cancelled?: true;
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

/** How the tools call the kit: the bash and the bundle found at startup, one project, one session. */
export interface KitContext {
  bash: string;
  kit: string;
  project: string;
  sessionId: string;
  timeoutMs?: number;
  /** The time limit for a task's check. Default: 10 minutes. */
  checkLimit?: CheckLimit;
}

/** The kit's JSON document, as its docs/machine-output.md describes it. */
export interface KitJson {
  schema: string;
  data: Record<string, unknown>;
  warnings: string[];
  [field: string]: unknown;
}

/** A failure keeps the kit's document when the kit refused and gave data for it. */
export type KitAnswer = { ok: true; answer: KitJson } | { ok: false; message: string; answer?: KitJson };

/**
 * What may happen to a command that takes too long (DEC-21). A `change` writes claims, and is never
 * stopped partway, since that can leave a lock behind. A `check` runs the project's own command, and
 * is stopped with everything it started, also when the client cancels.
 */
export type RunKind = 'read' | 'change' | 'check';

export interface RunOptions {
  kind?: RunKind;
  /** Default: the context's own, or 30 s. */
  timeoutMs?: number;
  /** Cancels a `check`. The other kinds run to their end. */
  signal?: AbortSignal;
}

/** Variables that would make the kit or git work on another project than the folder it runs in. */
const REDIRECTING = new Set(['SDD_ROOT', 'SDD_REQUIREMENTS', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_CEILING_DIRECTORIES']);

function kitEnv(sessionId: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(process.env)) {
    const name = k.toUpperCase(); // Windows ignores case in variable names
    if (!REDIRECTING.has(name) && name !== 'JSDD_SESSION_ID') env[k] = v;
  }
  env.JSDD_SESSION_ID = sessionId;
  return env;
}

const WINDOWS = process.platform === 'win32';
const GRACE_MS = 2_000;
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Signal a whole process group. False when nothing of it is left. */
function signalGroup(pid: number, signal: NodeJS.Signals | 0): boolean {
  try {
    return process.kill(-pid, signal);
  } catch (e) {
    // macOS answers EPERM, not ESRCH, while the last of a group is still on its way out.
    return (e as NodeJS.ErrnoException).code !== 'ESRCH';
  }
}

// Git Bash has no signals from outside, and bash.exe may be a launcher, so the pid Node.js knows isn't
// the kit's. A check therefore starts through REPORT_PID, which writes its own Git Bash pid (the id of
// its process group) as the first line of stderr, and STOP_GROUP ends each process of that group with
// the native programs under it, until a pass finds none: the kit may be starting more meanwhile.
const REPORT_PID = 'echo "$$" >&2; exec "$BASH" "$@"';
const STOP_GROUP = `for pass in 1 2 3 4 5; do
  found=
  for p in /proc/[0-9]*; do
    group=
    read -r group 2>/dev/null <"$p/pgid"
    if [ "$group" = "$1" ]; then
      found=1
      read -r pid 2>/dev/null <"$p/winpid" && taskkill //F //T //PID "$pid"
    fi
  done
  [ -n "$found" ] || break
done`;
const PID_LINE = /^(\d+)\r?\n/;
const PID_WAIT_MS = 5_000;

/**
 * The pid a check reports through REPORT_PID, which may not have arrived yet when it is stopped.
 * `closed` when the check ended without one, `silent` when none came in time.
 */
export function groupPid(
  child: Pick<EventEmitter, 'on' | 'off'> & { stderr: Pick<EventEmitter, 'on' | 'off'> },
  stderr: () => string,
  waitMs = PID_WAIT_MS,
): Promise<string> {
  return new Promise((resolve) => {
    const settle = (result: string) => {
      clearTimeout(timer);
      child.off('close', onClose);
      child.stderr.off('data', onData);
      resolve(result);
    };
    const onData = () => {
      const pid = stderr().match(PID_LINE)?.[1];
      if (pid) settle(pid);
    };
    const onClose = () => settle('closed');
    const timer = setTimeout(() => settle('silent'), waitMs);
    child.on('close', onClose);
    child.stderr.on('data', onData);
    onData();
  });
}

async function stopOnWindows(child: ChildProcessByStdio<null, Readable, Readable>, bash: string, stderr: () => string): Promise<void> {
  const pid = await groupPid(child, stderr);
  if (pid === 'closed') return; // Windows may have given the child's pid to another program by now
  // Slashes are doubled only inside Git Bash. Detached, so that it outlives a server that ends meanwhile.
  const [command, args] = pid === 'silent' ? ['taskkill', ['/F', '/T', '/PID', String(child.pid)]] : [bash, ['-c', STOP_GROUP, 'stop', pid]];
  await new Promise<void>((resolve) => {
    const helper = spawn(command as string, args as string[], { stdio: 'ignore', detached: true, windowsHide: true, timeout: 10_000 });
    helper.on('error', () => resolve());
    helper.on('close', () => resolve());
  });
  child.kill();
}

/** Stop a check and everything it started. Resolves when all of it is gone, or after a few seconds. */
async function stopGroup(child: ChildProcessByStdio<null, Readable, Readable>, bash: string, stderr: () => string): Promise<void> {
  if (child.pid === undefined) return;
  if (WINDOWS) return stopOnWindows(child, bash, stderr);
  for (const signal of ['SIGTERM', 'SIGKILL'] as const) {
    signalGroup(child.pid, signal);
    for (const end = performance.now() + GRACE_MS; performance.now() < end; await pause(25)) {
      if (!signalGroup(child.pid, 0)) return;
    }
  }
}

/**
 * Run the bundled bin/jsdd in the project folder without blocking the server. Never rejects.
 * It runs detached, so that a killed server doesn't take a claim down with it, halfway (DEC-21).
 */
export function runJsddAsync(ctx: KitContext, args: string[], options: RunOptions = {}): Promise<JsddRun> {
  const { kind = 'read', signal, timeoutMs = ctx.timeoutMs ?? TIMEOUT_MS } = options;
  const cancellable = kind === 'check' ? signal : undefined;
  if (cancellable?.aborted) return Promise.resolve({ status: null, stdout: '', stderr: '', timedOut: false, cancelled: true });
  const reportsPid = WINDOWS && kind === 'check';
  return new Promise((resolve) => {
    const command = [jsddScript(ctx.kit), ...args];
    const child = spawn(ctx.bash, reportsPid ? ['-c', REPORT_PID, 'jsdd', ...command] : command, {
      cwd: ctx.project,
      env: kitEnv(ctx.sessionId),
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
      windowsHide: true,
    });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    let stopping = false;
    const errors = () => Buffer.concat(err).toString('utf8');
    const finish = (status: number | null, why: Partial<JsddRun> = {}) => {
      clearTimeout(timer);
      cancellable?.removeEventListener('abort', onCancel);
      const stderr = reportsPid ? errors().replace(PID_LINE, '') : errors();
      resolve({ status, stdout: Buffer.concat(out).toString('utf8'), timedOut: false, ...why, stderr: stderr || (why.stderr ?? '') });
    };
    const pipes = [child.stdout, child.stderr] as Array<typeof child.stdout & { unref(): void }>;
    const closePipes = () => pipes.forEach((p) => p.destroy());
    const stop = (why: Partial<JsddRun>) => {
      if (stopping) return;
      stopping = true;
      void stopGroup(child, ctx.bash, errors).then(() => {
        closePipes();
        finish(null, why);
      });
    };
    const onCancel = () => stop({ cancelled: true });
    const timer = setTimeout(() => {
      if (kind === 'check') return stop({ timedOut: true });
      if (kind === 'change') {
        // Left to finish. Its pipes stay open and read, since writing to a closed one would end it.
        for (const p of [child, ...pipes]) p.unref();
      } else {
        // A child of bash may outlive it and hold the pipes, so a timeout doesn't wait for `close`.
        child.kill('SIGKILL');
        closePipes();
      }
      finish(null, { timedOut: true });
    }, timeoutMs);
    cancellable?.addEventListener('abort', onCancel);
    child.stdout.on('data', (d: Buffer) => out.push(d));
    child.stderr.on('data', (d: Buffer) => err.push(d));
    child.on('error', (e) => finish(null, { stderr: e.message }));
    child.on('close', (code) => {
      if (!stopping) finish(code);
    });
  });
}

function parseObject(text: string): Record<string, unknown> | undefined {
  try {
    const v: unknown = JSON.parse(text);
    return isObject(v) ? v : undefined;
  } catch {
    return undefined;
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isKitJson(v: Record<string, unknown>): v is KitJson {
  return typeof v.schema === 'string' && isObject(v.data) && Array.isArray(v.warnings) && v.warnings.every((w) => typeof w === 'string');
}

// The kit goes on for a moment after a check passes, so a stop can come too late to keep the box empty.
const AFTER_STOP =
  'with everything it started. The task stays claimed and unticked, unless the check had just passed: then the next tick_task says it is ticked.';

/** Turn a run into the kit's answer or one error message. Pure, so every outcome is unit-tested. */
export function readAnswer(run: JsddRun, timeoutMs = TIMEOUT_MS, kind: RunKind = 'read'): KitAnswer {
  if (run.cancelled) return { ok: false, message: `the call was cancelled and stopped, ${AFTER_STOP}` };
  if (run.timedOut && kind === 'check') {
    return {
      ok: false,
      message: `tick_task was not finished after ${timeoutMs / 1000} s and was stopped, ${AFTER_STOP} ${CHECK_TIMEOUT} in the server's launch configuration changes the limit`,
    };
  }
  if (run.timedOut) {
    const late = kind === 'change' ? '; it may still finish, so check the project status before trying again' : '';
    return { ok: false, message: `bin/jsdd did not answer within ${timeoutMs / 1000} s${late}` };
  }
  const parsed = parseObject(run.stdout);
  const document = parsed && kind !== 'read' ? safeDocument(parsed) : parsed;
  if (run.status === 0 && document?.ok === true && isKitJson(document)) return { ok: true, answer: document };
  const errors = Array.isArray(document?.errors) ? (document.errors as unknown[]) : [];
  const messages = errors.map((e) => (isObject(e) ? e.message : undefined)).filter((m) => typeof m === 'string' && m);
  if (messages.length) {
    const refusal = document && isKitJson(document) ? { answer: document } : {};
    return { ok: false, message: messages.join('; '), ...refusal };
  }
  const what =
    run.status === 0 ? "gave an answer that can't be read" : run.status === null ? 'failed' : `failed (exit ${run.status})`;
  const end = tail(run.stderr.trim() ? run.stderr : run.stdout);
  const out = kind === 'read' ? end : safeText(end);
  return { ok: false, message: `bin/jsdd ${what}${out ? `:\n${out}` : ''}` };
}

/**
 * Ask the bundled kit about the project. A failure message names the project folder, unless the kit
 * gave data with its refusal: that is about a spec or a task, not the folder.
 */
export async function askKit(ctx: KitContext, args: string[], options: RunOptions = {}): Promise<KitAnswer> {
  // Checked first: a spawn in a missing folder would report bash as missing.
  if (kindOf(ctx.project) !== 'dir') {
    return { ok: false, message: `the project folder ${ctx.project} does not exist or is not a folder` };
  }
  const answer = readAnswer(await runJsddAsync(ctx, args, options), options.timeoutMs ?? ctx.timeoutMs, options.kind);
  if (answer.ok || answer.answer || answer.message.includes(ctx.project)) return answer;
  return { ok: false, message: `${answer.message} (project folder: ${ctx.project})` };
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

export type KitCheck = { ok: true; version: string; bash: string } | { ok: false; message: string };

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
  return { ok: true, version, bash: f.bash };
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
