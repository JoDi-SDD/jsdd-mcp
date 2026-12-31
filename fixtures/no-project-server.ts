// The built server, started outside any kit project: its tools must fail, and with them the
// Inspector gate, which proves the gate can fail on a tool call. Not part of the package.
import { tmpdir } from 'node:os';

process.chdir(tmpdir());
delete process.env.JSDD_MCP_PROJECT;
// Imported after the folder change, and by a computed URL: typecheck runs before dist/ exists.
await import(new URL('../dist/server.js', import.meta.url).href);
