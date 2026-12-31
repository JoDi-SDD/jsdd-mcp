// What the launch configuration sets: the project the server works on (FR-STAT-03, DEC-20), and the
// time limit for a task's check (FR-WORK-03, DEC-21).
import path from 'node:path';

/**
 * The folder named by JSDD_MCP_PROJECT in the launch configuration, or else the one the server was
 * started in. Not checked here: the server starts anyway, and each tool reports a bad folder.
 */
export function projectFolder(env: NodeJS.ProcessEnv, cwd: string): string {
  const named = env.JSDD_MCP_PROJECT;
  return named?.trim() ? path.resolve(cwd, named) : cwd;
}

export const CHECK_TIMEOUT = 'JSDD_MCP_CHECK_TIMEOUT_SECONDS';

export type CheckLimit = { ok: true; ms: number } | { ok: false; message: string };

const DEFAULT_SECONDS = 600;
const LONGEST_SECONDS = 2_147_483; // a longer Node.js timer fires at once

/** How long a check may run. A bad value doesn't stop the server: tick_task refuses with the message. */
export function checkLimit(env: NodeJS.ProcessEnv): CheckLimit {
  const value = env[CHECK_TIMEOUT]?.trim();
  if (!value) return { ok: true, ms: DEFAULT_SECONDS * 1000 };
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return { ok: false, message: `${CHECK_TIMEOUT} in the server's launch configuration is "${value}", but must be a number of seconds above 0` };
  }
  return { ok: true, ms: Math.min(seconds, LONGEST_SECONDS) * 1000 };
}
