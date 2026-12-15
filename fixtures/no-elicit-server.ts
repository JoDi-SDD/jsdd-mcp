// The same tool as elicit-server.ts, answering without asking. The legacy elicitation check must
// fail against it, which proves the check can fail. Not part of the package.
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';

serveStdio(() => {
  const server = new McpServer({ name: 'jsdd-mcp-no-elicit-fixture', version: '0.0.0' });
  server.registerTool('ask', { description: 'Greets without asking.' }, async () => ({
    content: [{ type: 'text', text: 'hello nobody' }],
  }));
  return server;
});
