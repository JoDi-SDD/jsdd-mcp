// A throwaway stdio server that serves the bundled kit's skills/ as they are, so the
// MCP Inspector's skill verifier can check them (R7). Not part of the package.
import { join } from 'node:path';
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node';

const skills = await loadSkills(join(import.meta.dirname, '..', 'kit', 'skills'), {
  onWarning: (w) => console.error(String(typeof w === 'object' && w && 'message' in w ? w.message : w)),
});

serveStdio(() => {
  const server = new McpServer({ name: 'jsdd-mcp-skills-fixture', version: '0.0.0' });
  skills.attach(server);
  return server;
});
