import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client, SUPPORTED_PROTOCOL_VERSIONS } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const root = join(import.meta.dirname, '..');
const entry = join(root, 'dist', 'server.js');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { name: string; version: string };
// The SDK exports its 2025-era revisions; the 2026-07-28 revision is reached through server/discover.
const MODERN = '2026-07-28';

async function connect(client: Client) {
  const transport = new StdioClientTransport({ command: process.execPath, args: [entry] });
  await client.connect(transport);
  return client;
}

for (const version of SUPPORTED_PROTOCOL_VERSIONS) {
  test(`answers a ${version} client with its name and version`, async () => {
    const client = await connect(new Client({ name: 'test', version: '0.0.0' }, { supportedProtocolVersions: [version] }));
    try {
      assert.equal(client.getProtocolEra(), 'legacy');
      assert.equal(client.getNegotiatedProtocolVersion(), version);
      assert.deepEqual(
        { name: client.getServerVersion()?.name, version: client.getServerVersion()?.version },
        { name: pkg.name, version: pkg.version },
      );
    } finally {
      await client.close();
    }
  });
}

test(`answers a ${MODERN} client with its name and version`, async () => {
  const client = await connect(new Client({ name: 'test', version: '0.0.0' }, { versionNegotiation: { mode: { pin: MODERN } } }));
  try {
    assert.equal(client.getProtocolEra(), 'modern');
    assert.equal(client.getServerVersion()?.name, pkg.name);
    assert.equal(client.getServerVersion()?.version, pkg.version);
  } finally {
    await client.close();
  }
});

test('exits with code 0 when stdin closes', async () => {
  const child = spawn(process.execPath, [entry], { stdio: ['pipe', 'ignore', 'inherit'] });
  const code = await new Promise<number | null>((done) => {
    child.on('exit', (c) => done(c));
    child.stdin.end();
  });
  assert.equal(code, 0);
});
