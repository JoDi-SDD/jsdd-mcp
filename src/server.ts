#!/usr/bin/env node
// The jsdd-mcp server: a local stdio MCP server. It serves no tools yet.
import { readFileSync } from 'node:fs';
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { checkKit } from './kit.ts';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  name: string;
  version: string;
};

// The startup check runs before anything reads stdin, so a failing start answers nothing.
const kit = checkKit();
if (!kit.ok) {
  process.stderr.write(`${kit.message}\n`);
  // No process.exit(): stderr is often a pipe, and pipe writes can be async, so let it flush.
  process.exitCode = 1;
} else {
  // serveStdio answers both protocol eras: 2025-era initialize and 2026-07-28 server/discover.
  serveStdio(() => new McpServer({ name: pkg.name, version: pkg.version }));
}
