// What get_status and get_coverage share: the project they work on, errors, read-only use, and the
// text form of an answer (FR-STAT-01 to 03; AC-8 to AC-12).
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { McpServer } from '@modelcontextprotocol/server';
import { findBash } from '../src/kit.ts';
import { projectFolder } from '../src/project.ts';
import { registerTools } from '../src/tools.ts';
import { cleanup, tempDir, writeScript } from './helpers/package-copy.ts';
import {
  callError, callOk, emptyRepo, eras, kitAnswer, makeProject, packageWithFakeKit, withServer, writeSpec,
  type ServerOptions,
} from './helpers/project.ts';

after(cleanup);

const TOOLS = ['get_status', 'get_coverage'] as const;

/** A project unlike makeProject()'s: one spec and one requirement of its own. */
function otherProject(prefix: string): string {
  const dir = emptyRepo(prefix);
  writeSpec(dir, '042', 'other', 'done', ['FR-OTHER-01']);
  mkdirSync(join(dir, 'docs'));
  writeFileSync(
    join(dir, 'docs', 'requirements.md'),
    '# Requirements\n\n| ID | Requirement | Source | Pri |\n|---|---|---|---|\n| FR-OTHER-01 | Other. | brief | M |\n',
  );
  return dir;
}

test('projectFolder: the named folder, resolved against the start folder; blank counts as not set', () => {
  const cwd = tempDir('jsdd-cwd-');
  assert.equal(projectFolder({}, cwd), cwd);
  assert.equal(projectFolder({ JSDD_MCP_PROJECT: ' ' }, cwd), cwd);
  assert.equal(projectFolder({ JSDD_MCP_PROJECT: 'a b' }, cwd), join(cwd, 'a b'));
  assert.equal(projectFolder({ JSDD_MCP_PROJECT: cwd }, '/elsewhere'), cwd);
});

for (const era of eras) {
  test(`both tools report on the start folder's project, or on the named one (${era.era})`, async () => {
    // AC-8
    const first = makeProject();
    const second = otherProject('jsdd project two ');
    const nested = join(second, 'packages', 'inner');
    writeSpec(nested, '099', 'inner', 'done'); // the kit works on the repository's root, not on this
    const reportsOn = async (options: ServerOptions, project: string) => {
      const [spec, requirement] = project === first ? ['001', 'FR-ONE-01'] : ['042', 'FR-OTHER-01'];
      await withServer(era, options, async (client) => {
        const what = JSON.stringify(options);
        assert.equal((await callOk(client, 'get_status')).data.specs[0].id, spec, what);
        assert.equal((await callOk(client, 'get_coverage')).data.requirements[0].id, requirement, what);
      });
    };
    await reportsOn({ cwd: first }, first);
    await reportsOn({ cwd: second }, second);
    await reportsOn({ cwd: first, env: { JSDD_MCP_PROJECT: second } }, second);
    await reportsOn({ cwd: nested }, second);
    await reportsOn({ cwd: first, env: { JSDD_MCP_PROJECT: nested } }, second);
    const decoys = {
      SDD_ROOT: first,
      SDD_REQUIREMENTS: join(first, 'docs', 'requirements.md'),
      GIT_DIR: join(first, '.git'),
      GIT_WORK_TREE: first,
      GIT_COMMON_DIR: join(first, '.git'),
    };
    await reportsOn({ cwd: second, env: decoys }, second);
    await reportsOn({ cwd: first, env: { ...decoys, JSDD_MCP_PROJECT: second } }, second);
    // Would keep git from looking above `nested`, and so make it the project.
    await reportsOn({ cwd: nested, env: { GIT_CEILING_DIRECTORIES: realpathSync(second) } }, second);
  });

  test(`without a kit project, the server starts and both tools name the folder and the problem (${era.era})`, async () => {
    // AC-9
    const empty = emptyRepo();
    const missing = join(empty, 'missing');
    for (const [options, folder, problem] of [
      [{ cwd: empty }, empty, 'no specs/ folder'],
      [{ cwd: empty, env: { JSDD_MCP_PROJECT: missing } }, missing, 'does not exist'],
    ] as const) {
      await withServer(era, options, async (client) => {
        assert.ok((await client.listResources()).resources.length > 0, 'skills are listed');
        for (const tool of TOOLS) {
          const message = await callError(client, tool);
          assert.ok(message.startsWith(`Could not get the ${tool === 'get_status' ? 'project status' : 'requirement coverage'}: `), message);
          assert.ok(message.includes(folder), `names ${folder}: ${message}`);
          assert.ok(message.includes(problem), `says "${problem}": ${message}`);
        }
      });
    }
  });

  test(`a kit that fails or answers nonsense gives an error, and the server goes on (${era.era})`, async () => {
    // AC-10
    const project = emptyRepo();
    const refusal = JSON.stringify({ ok: false, errors: [{ message: 'the kit says no' }] });
    for (const [body, expected] of [
      ["echo 'first line' >&2; echo 'last line' >&2; exit 3", /failed \(exit 3\):\nfirst line\r?\nlast line/],
      [`echo '${refusal}'; exit 1`, /the kit says no/],
      ['echo nonsense', /can't be read:\nnonsense/],
    ] as const) {
      await withServer(era, { cwd: project, root: packageWithFakeKit(body) }, async (client) => {
        const count = (await client.listTools()).tools.length;
        for (const tool of TOOLS) {
          assert.match(await callError(client, tool), expected);
          assert.equal((await client.listTools()).tools.length, count, 'a following request is answered');
        }
      });
    }
  });

  test(`both tools change nothing, are marked read-only, and repeat their answer as text (${era.era})`, async () => {
    const project = makeProject();
    const claims = kitAnswer(project, 'claims');
    const before = hashes(project);
    await withServer(era, { cwd: project }, async (client) => {
      // AC-11
      const tools = (await client.listTools()).tools.filter((t) => (TOOLS as readonly string[]).includes(t.name));
      assert.equal(tools.length, TOOLS.length);
      for (const t of tools) assert.equal(t.annotations?.readOnlyHint, true, `${t.name} is read-only`);
      // AC-12
      for (const name of TOOLS) {
        const r = await client.callTool({ name, arguments: {} });
        const content = r.content as Array<{ type: string; text: string }>;
        assert.deepEqual(content.map((c) => c.type), ['text']);
        assert.ok(r.structuredContent);
        assert.deepEqual(JSON.parse(content[0].text), r.structuredContent);
      }
    });
    assert.deepEqual(hashes(project), before, 'no file changed');
    assert.deepEqual(kitAnswer(project, 'claims'), claims, 'no claim changed');
  });
}

/** The sha256 of every file under `dir`, its .git folder (where claims live) included. */
function hashes(dir: string): Record<string, string> {
  const files = readdirSync(dir, { recursive: true, withFileTypes: true }).filter((d) => d.isFile());
  return Object.fromEntries(
    files
      .map((d) => join(d.parentPath, d.name))
      .sort()
      .map((f) => [relative(dir, f), createHash('sha256').update(readFileSync(f)).digest('hex')]),
  );
}

test('a kit that never answers gives a timeout error, and the server goes on', async () => {
  // AC-10. In memory, so the timeout can be short. `cd /` keeps the leftover sleep out of the
  // temp folders, which Windows could not delete otherwise.
  const kit = tempDir('jsdd-kit-');
  mkdirSync(join(kit, 'bin'));
  writeScript(join(kit, 'bin', 'jsdd'), 'cd /\nsleep 5');
  const bash = findBash(process.env, process.platform);
  assert.ok(bash, 'bash found');
  const project = emptyRepo();
  const server = new McpServer({ name: 'test', version: '0.0.0' });
  registerTools(server, { bash, kit, project, sessionId: 'test', timeoutMs: 500 });
  const client = new Client({ name: 'test', version: '0.0.0' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  try {
    const count = (await client.listTools()).tools.length;
    for (const tool of TOOLS) {
      const slow = callError(client, tool);
      let answered = false;
      void slow.then(() => (answered = true));
      assert.equal((await client.listTools()).tools.length, count);
      assert.equal(answered, false, 'another request is answered while the kit runs');
      const message = await slow;
      assert.match(message, /did not answer within 0\.5 s/);
      assert.ok(message.includes(project), message);
      assert.equal((await client.listTools()).tools.length, count, 'a following request is answered');
    }
  } finally {
    await client.close();
  }
});
