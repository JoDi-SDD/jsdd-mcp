// The built server serves the bundled kit's skills exactly as bundled, on both protocol eras
// (FR-SKL-01..03; AC-1, AC-2, AC-3, AC-4, AC-7, AC-9, AC-10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { SKILLS_EXTENSION_ID, SkillsClient } from '@modelcontextprotocol/client/ext/skills';
import { repoRoot } from './helpers/package-copy.ts';

const entry = join(repoRoot, 'dist', 'server.js');
const skillsDir = join(repoRoot, 'kit', 'skills');
const MODERN = '2026-07-28';
const LEGACY = '2025-11-25';

const eras = [
  { era: 'legacy', options: { supportedProtocolVersions: [LEGACY] } },
  { era: 'modern', options: { versionNegotiation: { mode: { pin: MODERN } } } },
] as const;

/** Every file under `dir`, as forward-slash paths relative to it. */
function filesIn(dir: string): string[] {
  return (readdirSync(dir, { recursive: true, withFileTypes: true }) as Array<{ isFile(): boolean; parentPath: string; name: string }>)
    .filter((d) => d.isFile())
    .map((d) => relative(dir, join(d.parentPath, d.name)).split(sep).join('/'))
    .sort();
}

/** `name` and `description` from a SKILL.md's frontmatter, read as plain `key: value` lines. */
function frontmatter(file: string): Record<string, string> {
  const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const block = /^---\n([\s\S]*?)\n---/.exec(text);
  assert.ok(block, `${file} has frontmatter`);
  const fields: Record<string, string> = {};
  for (const line of block[1].split('\n')) {
    const m = /^(name|description):\s*(.*)$/.exec(line);
    if (m) fields[m[1]] = m[2].replace(/^(["'])(.*)\1$/, '$2');
  }
  return fields;
}

const bundled = readdirSync(skillsDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort();

async function connect(options: object, skills = true): Promise<Client> {
  const client = new Client(
    { name: 'test', version: '0.0.0' },
    { ...options, ...(skills ? { capabilities: { extensions: { [SKILLS_EXTENSION_ID]: {} } } } : {}) },
  );
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [entry], stderr: 'inherit' }));
  return client;
}

test('the bundle holds skills to serve', () => {
  assert.ok(bundled.length > 0, 'kit/skills has skill folders');
});

for (const { era, options } of eras) {
  test(`serves every bundled skill exactly as bundled (${era})`, async () => {
    const client = await connect(options);
    try {
      assert.equal(client.getProtocolEra(), era);
      // AC-1
      assert.ok(client.getServerCapabilities()?.extensions?.[SKILLS_EXTENSION_ID], 'Skills extension declared');
      const skills = new SkillsClient(client);
      assert.ok(skills.supported);

      // AC-2: one entry per folder, named and described as in its SKILL.md.
      const { skills: entries } = await skills.list();
      const byName = new Map(entries.map((e) => [e.frontmatter.name, e]));
      assert.deepEqual([...byName.keys()].sort(), bundled);
      assert.equal(entries.length, bundled.length);

      for (const name of bundled) {
        const listed = byName.get(name)!;
        const fm = frontmatter(join(skillsDir, name, 'SKILL.md'));
        assert.equal(listed.frontmatter.name, fm.name);
        assert.equal(listed.frontmatter.description, fm.description);
        // AC-9: URIs carry the jsdd prefix.
        const base = `skill://jsdd/${name}/`;
        assert.equal(listed.uri, `${base}SKILL.md`);

        // AC-3: the manifest lists exactly the files on disk, with their sha256 and size.
        const { skill } = await skills.get(listed.uri);
        const onDisk = filesIn(join(skillsDir, name));
        const files = skill.resources;
        assert.ok(Array.isArray(files), `${name} lists its files (not "dynamic")`);
        const manifest = new Map(files.map((r) => [r.uri, r]));
        assert.deepEqual([...manifest.keys()].sort(), onDisk.map((f) => base + f).sort(), `${name} files`);
        for (const f of onDisk) {
          const bytes = readFileSync(join(skillsDir, name, ...f.split('/')));
          const r = manifest.get(base + f)!;
          assert.ok(r.uri.startsWith(base), r.uri); // AC-9
          assert.equal(r.digest.replace(/^sha256:/, ''), createHash('sha256').update(bytes).digest('hex'), `${name}/${f} digest`);
          assert.equal(r.size, bytes.length, `${name}/${f} size`);

          // AC-4: every file reads back byte for byte (read() also checks size and digest).
          const read = await skills.read(skill, f);
          assert.ok(read.verified);
          assert.ok(Buffer.from(read.bytes).equals(bytes), `${name}/${f} bytes`);
        }
      }

      // AC-10: resources/list holds each SKILL.md and nothing else.
      const { resources } = await client.listResources();
      assert.deepEqual(resources.map((r) => r.uri).sort(), bundled.map((n) => `skill://jsdd/${n}/SKILL.md`).sort());
    } finally {
      await client.close();
    }
  });

  test(`connects a client that declares no Skills extension (${era})`, async () => {
    // AC-7
    const client = await connect(options, false);
    try {
      assert.equal(client.getProtocolEra(), era);
      // The server has no tools yet, so the client answers listTools() itself with an empty list,
      // as it did before skills. resources/list does reach the server.
      assert.deepEqual((await client.listTools()).tools, []);
      const { resources } = await client.listResources();
      assert.equal(resources.length, bundled.length);
    } finally {
      await client.close();
    }
  });
}
