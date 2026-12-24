// Requests for anything outside the bundled skills are refused, and nothing outside them is
// returned (NFR-SEC-01; AC-5). Each URI is sent as a raw request with its literal spelling, so
// no client helper normalizes `..` or `%2e%2e` before the server sees it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client, type ClientOptions, type JSONRPCMessage, type Transport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { SKILLS_EXTENSION_ID } from '@modelcontextprotocol/client/ext/skills';
import { repoRoot } from './helpers/package-copy.ts';

const entry = join(repoRoot, 'dist', 'server.js');

const eras: Array<{ era: 'legacy' | 'modern'; options: ClientOptions }> = [
  { era: 'legacy', options: { supportedProtocolVersions: ['2025-11-25'] } },
  { era: 'modern', options: { versionNegotiation: { mode: { pin: '2026-07-28' } } } },
];

const uris = {
  'unknown skill': 'skill://jsdd/no-such-skill/SKILL.md',
  'unknown file in a known skill': 'skill://jsdd/verify/no-such-file.md',
  '../ to bin/jsdd': 'skill://jsdd/verify/../../bin/jsdd',
  '%2e%2e%2f to bin/jsdd': 'skill://jsdd/verify/%2e%2e%2f%2e%2e%2fbin/jsdd',
  'backslash traversal': 'skill://jsdd/verify/..%5c..%5cbin%5cjsdd',
  'literal backslash traversal': 'skill://jsdd/verify/..\\..\\bin\\jsdd',
  'absolute file path': `file://${join(repoRoot, 'kit-pin.json').replaceAll('\\', '/')}`,
  'absolute path in a skill URI': 'skill://jsdd//etc/passwd',
};

const methods = ['resources/read', 'skills/get', 'resources/directory/read'];

// Lines of files outside the skills that could not appear in an error by chance.
const distinctive = ['kit/bin/jsdd', 'kit-pin.json']
  .flatMap((f) => readFileSync(join(repoRoot, f), 'utf8').split(/\r?\n/))
  .map((l) => l.trim())
  .filter((l) => l.length >= 12);

/** Accepts any result, so a result the server should not have sent is seen, not rejected by a schema. */
const anyResult = { '~standard': { version: 1 as const, vendor: 'test', validate: (value: unknown) => ({ value }) } };

/** Keeps every message the server sends, so the test sees the raw responses. */
class Recording implements Transport {
  onmessage?: (message: JSONRPCMessage) => void;
  onclose?: () => void;
  onerror?: (error: Error) => void;
  readonly received: JSONRPCMessage[] = [];
  private readonly inner = new StdioClientTransport({ command: process.execPath, args: [entry], stderr: 'inherit' });
  async start() {
    this.inner.onmessage = (m) => {
      this.received.push(m);
      this.onmessage?.(m);
    };
    this.inner.onclose = () => this.onclose?.();
    this.inner.onerror = (e) => this.onerror?.(e);
    await this.inner.start();
  }
  send(message: JSONRPCMessage) {
    return this.inner.send(message);
  }
  close() {
    return this.inner.close();
  }
}

test('the distinctive-line guard has lines to look for', () => {
  assert.ok(distinctive.length >= 5, `${distinctive.length} lines`);
});

for (const { era, options } of eras) {
  test(`refuses every request outside the bundled skills (${era})`, async () => {
    const client = new Client(
      { name: 'test', version: '0.0.0' },
      { ...options, capabilities: { extensions: { [SKILLS_EXTENSION_ID]: {} } } },
    );
    const transport = new Recording();
    await client.connect(transport);
    try {
      assert.equal(client.getProtocolEra(), era);
      // The directory method is served, so its refusals below are not just "method not found".
      const listing = (await client.request(
        { method: 'resources/directory/read', params: { uri: 'skill://jsdd/verify' } },
        anyResult,
      )) as { resources: Array<{ uri: string }> };
      assert.deepEqual(listing.resources.map((r) => r.uri).sort(), [
        'skill://jsdd/verify/SKILL.md',
        'skill://jsdd/verify/references',
      ]);
      for (const method of methods) {
        for (const [what, uri] of Object.entries(uris)) {
          const before = transport.received.length;
          await assert.rejects(
            client.request({ method, params: { uri } }, anyResult),
            (e: unknown) => {
              assert.equal(typeof (e as { code?: unknown }).code, 'number', `${method} ${what}: a protocol error, got ${String(e)}`);
              return true;
            },
            `${method} refuses ${what}`,
          );
          const replies = transport.received.slice(before) as Array<{ result?: unknown; error?: unknown }>;
          assert.ok(replies.some((r) => r.error), `${method} ${what}: the server sent an error`);
          assert.ok(replies.every((r) => r.result === undefined), `${method} ${what}: no result`);
          const text = JSON.stringify(replies);
          for (const line of distinctive) assert.ok(!text.includes(line), `${method} ${what}: reply holds "${line}"`);
        }
      }
    } finally {
      await client.close();
    }
  });
}
