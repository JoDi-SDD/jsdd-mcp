// What the tools share: the project they work on, bad arguments, errors, how they are declared, and
// the text form of an answer (spec 007 AC-8 to AC-12; spec 008 AC-16 to AC-18).
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { McpServer } from '@modelcontextprotocol/server';
import { findBash } from '../src/kit.ts';
import { projectFolder } from '../src/project.ts';
import { registerTools } from '../src/tools.ts';
import { cleanup, tempDir, writeScript } from './helpers/package-copy.ts';
import {
  callError, callOk, callRefused, emptyRepo, eras, kitAnswer, makeProject, packageWithFakeKit, withServer, workProject, writeSpec,
  type ServerOptions,
} from './helpers/project.ts';

after(cleanup);

const TOOLS = ['get_status', 'get_coverage'] as const;
const WORK_TOOLS = ['claim_task', 'tick_task', 'release_claim'] as const;
const T1 = { spec: '001', task: 'T1' };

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

/** A client of the tools in memory, on a kit that never answers, so that the time limits can be short. */
async function silentKit(): Promise<{ client: Client; project: string }> {
  const kit = tempDir('jsdd-kit-');
  mkdirSync(join(kit, 'bin'));
  // `cd /` keeps the leftover sleep out of the temp folders, which Windows could not delete otherwise.
  writeScript(join(kit, 'bin', 'jsdd'), 'cd /\nsleep 5');
  const bash = findBash(process.env, process.platform);
  assert.ok(bash, 'bash found');
  const project = emptyRepo();
  const server = new McpServer({ name: 'test', version: '0.0.0' });
  registerTools(server, { bash, kit, project, sessionId: 'test', timeoutMs: 500, checkLimit: { ok: true, ms: 500 } });
  const client = new Client({ name: 'test', version: '0.0.0' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
  return { client, project };
}

test('a kit that never answers gives a timeout error, and the server goes on', async () => {
  // AC-10
  const { client, project } = await silentKit();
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

test('the three work tools: a kit that never answers gives an error, and the server goes on', async () => {
  // spec 008 AC-17
  const { client } = await silentKit();
  try {
    for (const [tool, expected] of [
      ['claim_task', /did not answer within 0\.5 s; it may still finish, so check the project status/],
      ['release_claim', /did not answer within 0\.5 s; it may still finish, so check the project status/],
      ['tick_task', /tick_task was not finished after 0\.5 s and was stopped/],
    ] as const) {
      assert.match((await callRefused(client, tool, T1)).message, expected);
      assert.ok((await client.listTools()).tools.length > 0, 'a following request is answered');
    }
  } finally {
    await client.close();
  }
});

for (const era of eras) {
  test(`the three work tools refuse a spec or task the kit can't read, without running it (${era.era})`, async () => {
    // spec 008 AC-16
    const project = emptyRepo();
    await withServer(era, { cwd: project, root: packageWithFakeKit('touch ran') }, async (client) => {
      for (const tool of WORK_TOOLS) {
        for (const [args, argument] of [
          [{ spec: '--force', task: 'T1' }, 'spec'],
          [{ spec: 'abc', task: 'T1' }, 'spec'],
          [{ spec: '001', task: 'next; ls' }, 'task'],
          [{ spec: '001', task: '--force' }, 'task'],
        ] as const) {
          assert.ok((await callError(client, tool, args)).includes(`data/${argument} `), `${tool} names ${argument}`);
        }
      }
    });
    assert.ok(!existsSync(join(project, 'ran')), 'bin/jsdd was not run');
  });

  test(`the three work tools report a missing project and an unreadable answer (${era.era})`, async () => {
    // spec 008 AC-17
    const empty = emptyRepo();
    const missing = join(empty, 'missing');
    for (const [options, problem] of [
      [{ cwd: empty }, /no specs\/ folder/],
      [{ cwd: empty, env: { JSDD_MCP_PROJECT: missing } }, /does not exist/],
      [{ cwd: empty, root: packageWithFakeKit('echo nonsense') }, /can't be read:\nnonsense/],
    ] as const) {
      await withServer(era, options, async (client) => {
        for (const tool of WORK_TOOLS) {
          assert.match((await callRefused(client, tool, T1)).message, problem);
          assert.ok((await client.listTools()).tools.length > 0, 'a following request is answered');
        }
      });
    }
  });

  test(`the three work tools are declared as changing the project, and repeat their answer as text (${era.era})`, async () => {
    // spec 008 AC-18
    const project = workProject([{ check: 'node --version', parallel: true }, { check: 'node --version', parallel: true }]);
    await withServer(era, { cwd: project }, async (client) => {
      const { tools } = await client.listTools();
      for (const name of WORK_TOOLS) assert.equal(tools.find((t) => t.name === name)?.annotations?.readOnlyHint, false, name);
      const tick = tools.find((t) => t.name === 'tick_task');
      assert.match(tick?.description ?? '', /runs the task's own check command/);
      assert.equal(tick?.annotations?.destructiveHint, true);

      for (const [name, args] of [
        ['claim_task', T1],
        ['tick_task', T1],
        ['claim_task', { spec: '001' }],
        ['release_claim', { spec: '001', task: 'T2' }],
      ] as const) {
        const r = await client.callTool({ name, arguments: args });
        assert.ok(!r.isError, JSON.stringify(r));
        const content = r.content as Array<{ type: string; text: string }>;
        assert.equal(content.length, 1);
        assert.deepEqual(JSON.parse(content[0].text), r.structuredContent);
      }
    });
  });
}
