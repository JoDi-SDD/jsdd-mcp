// A small kit project in a temp folder under git, the bundled bin/jsdd run in it for the expected
// answers and for claims, and a client connected to a server that works on it. Every folder is
// listed for cleanup() in package-copy.ts.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client, type ClientOptions } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { findBash, jsddScript, pinnedVersion } from '../../src/kit.ts';
import { copyPackage, repoRoot, tempDir, writeScript } from './package-copy.ts';

export interface Era {
  era: 'legacy' | 'modern';
  options: ClientOptions;
}

export const eras: Era[] = [
  { era: 'legacy', options: { supportedProtocolVersions: ['2025-11-25'] } },
  { era: 'modern', options: { versionNegotiation: { mode: { pin: '2026-07-28' } } } },
];

/** The kit's JSON document, loosely typed: tests compare it whole or pick from it. */
export interface KitDocument {
  schema: string;
  ok: boolean;
  warnings: string[];
  data: any;
}

/** The environment without the variables that change which project or session the kit uses. */
function plainEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env };
  for (const k of ['SDD_ROOT', 'SDD_REQUIREMENTS', 'GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_CEILING_DIRECTORIES', 'JSDD_MCP_PROJECT']) delete env[k];
  return env;
}

/** Run the repository's bundled bin/jsdd in `cwd` as `session`, and expect it to succeed. */
export function jsdd(cwd: string, session: string, ...args: string[]): string {
  const bash = findBash(process.env, process.platform);
  assert.ok(bash, 'bash found');
  const r = spawnSync(bash, [jsddScript(join(repoRoot, 'kit')), ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...plainEnv(), JSDD_SESSION_ID: session },
  });
  assert.equal(r.status, 0, `jsdd ${args.join(' ')}: ${r.stdout}${r.stderr}`);
  return r.stdout;
}

/** The kit's own answer, asked by a session that holds nothing. */
export function kitAnswer(cwd: string, ...args: string[]): KitDocument {
  return JSON.parse(jsdd(cwd, 'test-reader', ...args, '--json')) as KitDocument;
}

export function writeSpec(project: string, id: string, name: string, status: string, refs: string[] = []): void {
  const dir = join(project, 'specs', `${id}-${name}`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, 'spec.md'),
    `---\nid: ${id}\ntitle: "${name}"\ntype: feature\nstatus: ${status}\nphase: 1\ndepends_on: []\nrefs: [${refs
      .map((r) => `"${r}"`)
      .join(', ')}]\nupdated: 2026-01-01\n---\n\n# ${id} · ${name}\n\n## Changelog\n\n- 2026-01-01 Created.\n`,
  );
}

/** Change a spec's status on disk. */
export function setStatus(project: string, folder: string, status: string): void {
  const file = join(project, 'specs', folder, 'spec.md');
  writeFileSync(file, readFileSync(file, 'utf8').replace(/^status: .*$/m, `status: ${status}`));
}

/** Eight characters: the kit's texts shorten a longer session ID. */
export const CLAIMER = 'claimer1';

/** An empty folder under git: no kit project yet. */
export function emptyRepo(prefix = 'jsdd-project-'): string {
  const dir = tempDir(prefix);
  const env = plainEnv();
  const r = spawnSync('git', ['init', '--quiet', dir], { encoding: 'utf8', env });
  assert.equal(r.status, 0, r.stderr);
  return dir;
}

/**
 * A project with specs in several states: 001 done, 002 in progress, 003 ready to plan,
 * 004 claimed by CLAIMER, 005 parked for a reason that names a slash command, 006 blocked after
 * a declined verification, 007 with an invalid status.
 */
export function makeProject(prefix?: string): string {
  const dir = emptyRepo(prefix);
  writeSpec(dir, '001', 'finished', 'done', ['FR-ONE-01']);
  writeSpec(dir, '002', 'building', 'in-progress', ['FR-ONE-02']);
  writeFileSync(
    join(dir, 'specs', '002-building', 'tasks.md'),
    '# 002\n\n## Tasks\n\n- [x] **T1** First\n  - check: `true`\n\n- [ ] **T2** Second\n  - check: `true`\n',
  );
  writeSpec(dir, '003', 'ready', 'draft');
  writeSpec(dir, '004', 'claimed', 'draft');
  writeSpec(dir, '005', 'parked', 'draft');
  writeSpec(dir, '006', 'declined', 'blocked');
  writeFileSync(join(dir, 'specs', '006-declined', 'verify-report.md'), '# 006\n\n**Decision:** declined (someone)\n');
  writeSpec(dir, '007', 'invalid', 'nonsense');
  mkdirSync(join(dir, 'docs'));
  writeFileSync(
    join(dir, 'docs', 'requirements.md'),
    [
      '# Requirements',
      '',
      '| ID | Requirement | Source | Pri |',
      '|---|---|---|---|',
      '| FR-ONE-01 | First. | brief | M |',
      '| FR-ONE-02 | Second. | brief | M |',
      '| FR-ONE-03 | Third. | brief | M |',
      '| FR-TWO-01 | Fourth. | brief | M |',
      '| FR-TWO-02 | Fifth. | brief | S |',
      '| FR-TWO-03 | Sixth. | brief | C |',
      '| NFR-SEC-01 | Seventh. | brief | M |',
      '',
    ].join('\n'),
  );
  writeFileSync(
    join(dir, 'PLAN.md'),
    '# Plan\n\n## Phase 1: First\n\n- [ ] One · FR-ONE\n- [ ] Security · NFR-SEC-01\n\n## Phase 2: Second\n\n- [ ] Two · FR-TWO\n',
  );
  jsdd(dir, CLAIMER, 'claim', '004');
  jsdd(dir, CLAIMER, 'park', '005', 'spec.approve', 'decide, then run /jsdd:specify 005');
  return dir;
}

export interface ServerOptions {
  cwd: string;
  env?: Record<string, string>;
  /** The package whose dist/server.js to start. Default: this repository. */
  root?: string;
}

/** Start the built server and connect a client to it on one protocol era. */
export async function connect(era: Era, { cwd, env = {}, root = repoRoot }: ServerOptions): Promise<Client> {
  const client = new Client({ name: 'test', version: '0.0.0' }, era.options);
  await client.connect(
    new StdioClientTransport({ command: process.execPath, args: [join(root, 'dist', 'server.js')], cwd, env, stderr: 'inherit' }),
  );
  assert.equal(client.getProtocolEra(), era.era);
  return client;
}

/** Connect, run `use`, and always close: an open server would keep Windows from deleting its folder. */
export async function withServer(era: Era, options: ServerOptions, use: (client: Client) => Promise<void>): Promise<void> {
  const client = await connect(era, options);
  try {
    await use(client);
  } finally {
    await client.close();
  }
}

/** Call a tool that must succeed, and return its structured answer. */
export async function callOk(client: Client, name: string, args: Record<string, unknown> = {}): Promise<KitDocument> {
  const r = await client.callTool({ name, arguments: args });
  assert.ok(!r.isError, JSON.stringify(r.content));
  assert.ok(r.structuredContent, 'structured data');
  return r.structuredContent as unknown as KitDocument;
}

/** Call a tool that must fail, and return its error text. */
export async function callError(client: Client, name: string, args: Record<string, unknown> = {}): Promise<string> {
  const r = await client.callTool({ name, arguments: args });
  assert.equal(r.isError, true, `${name} fails: ${JSON.stringify(r)}`);
  const [block] = r.content as Array<{ type: string; text?: string }>;
  assert.equal(block.type, 'text');
  return block.text!;
}

/**
 * A copy of the built package whose bin/jsdd still reports its version, so the server starts, and
 * runs `body` for every other command.
 */
export function packageWithFakeKit(body: string): string {
  const root = copyPackage();
  const version = JSON.stringify({ ok: true, data: { version: pinnedVersion(root) } });
  writeScript(join(root, 'kit', 'bin', 'jsdd'), `if [ "$1" = version ]; then echo '${version}'; exit 0; fi\n${body}`);
  return root;
}
