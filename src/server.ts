#!/usr/bin/env node
// The jsdd-mcp server: a local stdio MCP server. It serves the bundled kit's skills,
// and its rules as tools.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { checkKit, kitRoot, type KitContext } from './kit.ts';
import { checkLimit, projectFolder } from './project.ts';
import { loadBundledSkills } from './skills.ts';
import { registerTools } from './tools.ts';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  name: string;
  version: string;
};

// The startup checks run before anything reads stdin, so a failing start answers nothing.
// No process.exit() on failure: stderr is often a pipe, and pipe writes can be async, so let it flush.
const kit = checkKit();
const skills = kit.ok ? await loadBundledSkills(kitRoot()) : undefined;
if (!kit.ok || !skills?.ok) {
  process.stderr.write(`${!kit.ok ? kit.message : (skills as { message: string }).message}\n`);
  process.exitCode = 1;
} else {
  const { catalog } = skills;
  const ctx: KitContext = {
    bash: kit.bash,
    kit: kitRoot(),
    project: projectFolder(process.env, process.cwd()),
    sessionId: randomUUID(), // this server's own claims owner (DEC-10)
    checkLimit: checkLimit(process.env),
  };
  // serveStdio answers both protocol eras: 2025-era initialize and 2026-07-28 server/discover.
  serveStdio(() => {
    const server = new McpServer({ name: pkg.name, version: pkg.version });
    catalog.attach(server); // before connecting, as the SDK requires
    registerTools(server, ctx);
    return server;
  });
}
