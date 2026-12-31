// Which project the server works on (FR-STAT-03, DEC-20).
import path from 'node:path';

/**
 * The folder named by JSDD_MCP_PROJECT in the launch configuration, or else the one the server was
 * started in. Not checked here: the server starts anyway, and each tool reports a bad folder.
 */
export function projectFolder(env: NodeJS.ProcessEnv, cwd: string): string {
  const named = env.JSDD_MCP_PROJECT;
  return named?.trim() ? path.resolve(cwd, named) : cwd;
}
