// A throwaway stdio server for the legacy elicitation check (R9). Not part of the package.
// Its one tool asks a form question through `inputRequired`. On a 2025-era connection the SDK's
// legacy shim turns that into a real elicitation/create request to the client.
import { McpServer, acceptedContent, inputRequired } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';

serveStdio(() => {
  const server = new McpServer({ name: 'jsdd-mcp-elicit-fixture', version: '0.0.0' });
  server.registerTool('ask', { description: 'Ask the user for a name, then greet it.' }, async (ctx) => {
    const answer = acceptedContent<{ name: string }>(ctx.mcpReq.inputResponses, 'name');
    if (answer) return { content: [{ type: 'text', text: `hello ${answer.name}` }] };
    return inputRequired({
      inputRequests: {
        name: inputRequired.elicit({
          message: 'What name should the fixture greet?',
          requestedSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
        }),
      },
    });
  });
  return server;
});
