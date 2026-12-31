#!/usr/bin/env node
// The work tools through MCP Inspector (spec 008 R18): on both protocol eras, one session claims a
// task, gets a failing check's output, ticks a task whose check passes, and releases a claim. A claim
// belongs to one session, and Inspector's --cli starts a server per call, so mcpdo drives this.
// Usage: node scripts/check-work-tools.mjs [--server <command> [args...]]   (default: node dist/server.js)
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, root, serverCommand, startMcpdo } from './mcpdo.mjs';

const server = serverCommand([process.execPath, join(root, 'dist', 'server.js')]);

/** A project whose T1 has a failing check and T2 a passing one; either can be done first. */
function makeProject(dir) {
  const git = spawnSync('git', ['init', '--quiet', dir], { encoding: 'utf8' });
  if (git.status !== 0) throw new Error(`git init failed: ${git.stderr}`);
  const spec = join(dir, 'specs', '001-work');
  mkdirSync(spec, { recursive: true });
  writeFileSync(
    join(spec, 'spec.md'),
    '---\nid: 001\ntitle: "Work"\ntype: feature\nstatus: planned\nphase: 1\ndepends_on: []\nrefs: []\nupdated: 2026-01-01\n---\n\n# 001 · Work\n',
  );
  writeFileSync(
    join(spec, 'tasks.md'),
    '# 001\n\n## Tasks\n\n- [ ] **T1** [P] Fails\n  - check: `node fail.mjs`\n\n- [ ] **T2** [P] Passes\n  - check: `node --version`\n',
  );
  writeFileSync(join(dir, 'fail.mjs'), "console.log('this check fails'); process.exitCode = 3;\n");
}

const mcpdo = startMcpdo();
const connections = [];
const folders = [];
let failed = false;
try {
  for (const era of ['legacy', 'modern']) {
    const project = mkdtempSync(join(tmpdir(), 'jsdd-work-'));
    folders.push(project);
    makeProject(project);
    const conn = `work${era}`;
    connections.push(conn);
    mcpdo.connect(`${era} era: connect`, [`@${conn}`, '--era', era, '-e', `JSDD_MCP_PROJECT=${project}`, '--', ...server]);

    const step = (what, tool, task, ok, mayFail = false) => {
      const name = `${era} era: ${what}`;
      const r = mcpdo.json(name, [`@${conn}`, 'tools/call', '--tool-name', tool, '--tool-arg', 'spec=001', ...(task ? [`task=${task}`] : [])], { mayFail });
      expect(name, Boolean(r.isError) === mayFail, r);
      expect(name, ok(r.structuredContent?.data ?? {}), r);
      console.log(`work tools passed on the ${era} era: ${what}`);
    };
    step('claim the next task', 'claim_task', undefined, (d) => d.outcome === 'claimed' && d.task === 'T1');
    step("a failing check's output", 'tick_task', 'T1', (d) => d.ticked === false && d.exit_code === 3 && /this check fails/.test(d.output?.tail), true);
    step('claim a named task', 'claim_task', 'T2', (d) => d.outcome === 'claimed' && d.task === 'T2');
    step('tick a task whose check passes', 'tick_task', 'T2', (d) => d.ticked === true);
    step('release a claim', 'release_claim', 'T1', (d) => d.outcome === 'released');
  }
} catch (e) {
  failed = true;
  console.error(`work tools check failed on the ${e.message}`);
} finally {
  mcpdo.stop(...connections);
  for (const f of folders) rmSync(f, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
process.exit(failed ? 1 : 0);
