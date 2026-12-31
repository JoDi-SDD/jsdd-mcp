#!/usr/bin/env node
// The legacy elicitation check (DEC-16, specs/003-client-support): a client on the 2025-11-25
// revision completes a form elicitation round trip with a server on this project's SDK, through
// the SDK's legacy shim. Driven by MCP Inspector's mcpdo; each step fails the check on its own.
// Usage: node scripts/check-legacy-elicitation.mjs [--server <command> [args...]]
//        (default: node fixtures/elicit-server.ts)
import { join } from 'node:path';
import { expect, serverCommand, startMcpdo } from './mcpdo.mjs';

const REVISION = '2025-11-25';
const ANSWER = 'jsdd';
const server = serverCommand([process.execPath, join('fixtures', 'elicit-server.ts')]);
const conn = 'jsddfx';
const mcpdo = startMcpdo();

let failed = false;
try {
  mcpdo.connect('step 1 (connect)', [`@${conn}`, '--era', 'legacy', '--elicit', 'form', '--', ...server]);

  let what = 'step 2 (negotiated revision)';
  const show = mcpdo.json(what, [`@${conn}`, 'connections/show', conn]);
  expect(what, show.protocolEra === 'legacy' && show.protocolVersion === REVISION, show);

  what = 'step 3 (tool call asks the client)';
  const call = mcpdo.json(what, [`@${conn}`, 'tools/call', 'ask']);
  const pending = call.elicitationPending;
  expect(what, pending?.mode === 'form' && pending?.origin === 'server-request' && pending?.elicitationId, call);

  what = 'step 4 (answer reaches the server)';
  const result = mcpdo.json(what, ['elicitation/respond', pending.elicitationId, `name:=${ANSWER}`]);
  const text = result?.content?.find((b) => b.type === 'text')?.text;
  expect(what, text === `hello ${ANSWER}`, result);

  console.log(`legacy elicitation round trip passed on ${REVISION}`);
} catch (e) {
  failed = true;
  console.error(`legacy elicitation check failed: ${e.message}`);
} finally {
  mcpdo.stop(conn);
}
process.exit(failed ? 1 : 0);
