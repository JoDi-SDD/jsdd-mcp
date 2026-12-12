import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client, SUPPORTED_PROTOCOL_VERSIONS, type JSONRPCMessage, type Transport } from '@modelcontextprotocol/client';

const root = join(import.meta.dirname, '..');
const entry = join(root, 'dist', 'server.js');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { name: string; version: string };
// The SDK exports its 2025-era revisions; the 2026-07-28 revision is reached through server/discover.
const MODERN = '2026-07-28';

/**
 * A stdio client transport that also keeps every raw line the server writes to stdout, so a test
 * can check that the server writes nothing there but protocol messages (R7).
 */
class RecordingTransport implements Transport {
  onmessage?: (message: JSONRPCMessage) => void;
  onclose?: () => void;
  onerror?: (error: Error) => void;
  readonly lines: string[] = [];
  readonly exited: Promise<number | null>;
  private readonly child: ChildProcessWithoutNullStreams;
  private buffer = '';

  constructor() {
    this.child = spawn(process.execPath, [entry], { stdio: ['pipe', 'pipe', 'inherit'] }) as unknown as ChildProcessWithoutNullStreams;
    this.exited = new Promise((done) => this.child.on('exit', (code) => done(code)));
  }

  async start() {
    this.child.stdout.on('data', (d: Buffer) => {
      this.buffer += d;
      let i;
      while ((i = this.buffer.indexOf('\n')) >= 0) {
        const line = this.buffer.slice(0, i).replace(/\r$/, '');
        this.buffer = this.buffer.slice(i + 1);
        this.lines.push(line);
        try {
          this.onmessage?.(JSON.parse(line) as JSONRPCMessage);
        } catch (e) {
          this.onerror?.(e as Error);
        }
      }
    });
    this.child.on('close', () => this.onclose?.());
  }

  async send(message: JSONRPCMessage) {
    this.child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  async close() {
    this.child.stdin.end();
    await this.exited;
  }
}

function assertOnlyProtocolLines(lines: string[]) {
  assert.ok(lines.length > 0, 'the server wrote something');
  for (const line of lines) {
    const msg = JSON.parse(line) as { jsonrpc?: unknown };
    assert.equal(msg.jsonrpc, '2.0', `not a JSON-RPC message: ${line}`);
  }
}

async function check(client: Client, expectEra: 'legacy' | 'modern', version?: string) {
  const transport = new RecordingTransport();
  await client.connect(transport);
  try {
    assert.equal(client.getProtocolEra(), expectEra);
    if (version) assert.equal(client.getNegotiatedProtocolVersion(), version);
    assert.deepEqual(
      { name: client.getServerVersion()?.name, version: client.getServerVersion()?.version },
      { name: pkg.name, version: pkg.version },
    );
  } finally {
    await client.close();
  }
  assert.equal(await transport.exited, 0, 'exits with code 0 when stdin closes');
  assertOnlyProtocolLines(transport.lines);
}

for (const version of SUPPORTED_PROTOCOL_VERSIONS) {
  test(`answers a ${version} client with its name and version, writing only protocol messages`, async () => {
    await check(new Client({ name: 'test', version: '0.0.0' }, { supportedProtocolVersions: [version] }), 'legacy', version);
  });
}

test(`answers a ${MODERN} client with its name and version, writing only protocol messages`, async () => {
  await check(new Client({ name: 'test', version: '0.0.0' }, { versionNegotiation: { mode: { pin: MODERN } } }), 'modern');
});

test('exits with code 0 when stdin closes', async () => {
  const child = spawn(process.execPath, [entry], { stdio: ['pipe', 'ignore', 'inherit'] });
  const code = await new Promise<number | null>((done) => {
    child.on('exit', (c) => done(c));
    child.stdin.end();
  });
  assert.equal(code, 0);
});
