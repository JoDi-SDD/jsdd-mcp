#!/usr/bin/env node
// Run the MCP Inspector's skill verifier against a server serving the bundled skills/.
// Exits with the Inspector's exit code: 0 verified; 7, 8, 9, 13, 14 and others are failures.
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const INSPECTOR = '@modelcontextprotocol/inspector@2.19.0';
const r = spawnSync(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  [
    '--yes', INSPECTOR, '--cli', '--connect-timeout', '60000',
    process.execPath, join('fixtures', 'skills-server.ts'),
    '--method', 'skills/list', '--verify', '--require-digests',
  ],
  { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' },
);
if (r.error) console.error(r.error.message);
process.exit(r.status ?? 1);
