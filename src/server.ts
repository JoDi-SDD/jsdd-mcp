#!/usr/bin/env node
// The jsdd-mcp server: a local stdio MCP server. Phase 0 serves no tools yet.
import { readFileSync } from 'node:fs';
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  name: string;
  version: string;
};

export const serverName = pkg.name;

// serveStdio answers both protocol eras: 2025-era initialize and 2026-07-28 server/discover.
serveStdio(() => new McpServer({ name: pkg.name, version: pkg.version }));
