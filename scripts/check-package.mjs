#!/usr/bin/env node
// Pack the package, install it into a clean folder, and run the bundled bin/jsdd from the
// installed copy. Fails unless it reports the version in the pin.
// Then start the installed server from a folder holding a decoy kit, with the decoy's bin/ first on
// PATH, and expect it to answer: it must use the kit inside its own package (FR-KIT-01).
// Usage: node scripts/check-package.mjs [--pin <file>]
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const i = process.argv.indexOf('--pin');
const pinFile = i > 0 ? resolve(process.argv[i + 1]) : join(root, 'kit-pin.json');
const expected = JSON.parse(readFileSync(pinFile, 'utf8')).version;
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', shell: process.platform === 'win32' && cmd === npm });
  if (r.status !== 0) {
    console.error(`${cmd} ${args.join(' ')} failed (${r.status ?? r.error?.message}):\n${r.stdout}${r.stderr}`);
    process.exit(1);
  }
  return r.stdout;
}

const work = mkdtempSync(join(tmpdir(), 'jsdd-mcp-pack-'));
try {
  run(npm, ['pack', '--silent', '--pack-destination', work], root);
  const tarball = readdirSync(work).find((f) => f.endsWith('.tgz'));
  if (!tarball) throw new Error('npm pack produced no tarball');
  const app = join(work, 'app');
  mkdirSync(app);
  writeFileSync(join(app, 'package.json'), '{"name":"check-package","private":true}\n');
  run(npm, ['install', '--silent', '--no-audit', '--no-fund', join(work, tarball)], app);
  const jsdd = join('node_modules', 'jsdd-mcp', 'kit', 'bin', 'jsdd');
  const out = JSON.parse(run('bash', [jsdd, 'version', '--json'], app));
  const actual = out?.data?.version;
  if (actual !== expected) {
    console.error(`installed bundle reports kit ${actual}, pin says ${expected}`);
    process.exit(1);
  }
  console.log(`installed package runs bundled bin/jsdd: kit ${actual}`);

  // A decoy kit in the working folder and on PATH, reporting another version.
  const decoyBin = join(app, 'kit', 'bin');
  mkdirSync(decoyBin, { recursive: true });
  const decoyVersion = '9.9.9'; // kit-version-check: allow
  writeFileSync(join(decoyBin, 'jsdd'), `#!/usr/bin/env bash\necho '{"ok":true,"data":{"version":"${decoyVersion}"}}'\n`);
  chmodSync(join(decoyBin, 'jsdd'), 0o755);
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (k.toUpperCase() !== 'PATH') env[k] = v;
  env.PATH = `${decoyBin}${delimiter}${process.env.PATH ?? process.env.Path ?? ''}`;
  const initialize = { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'check-package', version: '0.0.0' } } };
  const server = spawnSync(process.execPath, [join('node_modules', 'jsdd-mcp', 'dist', 'server.js')], {
    cwd: app, env, input: `${JSON.stringify(initialize)}\n`, encoding: 'utf8', timeout: 60_000,
  });
  const reply = (server.stdout ?? '').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return undefined; } })[0];
  if (server.status !== 0 || reply?.result?.serverInfo?.name !== 'jsdd-mcp') {
    console.error(`installed server did not start next to a decoy kit (exit ${server.status ?? server.error?.message}):\n${server.stdout}${server.stderr}`);
    process.exit(1);
  }
  console.log('installed server uses its own kit, not the decoy in the working folder or on PATH');
} finally {
  rmSync(work, { recursive: true, force: true });
}
