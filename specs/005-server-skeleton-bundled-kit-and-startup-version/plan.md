# 005 · Plan: Server skeleton, bundled kit, and startup version check

## Approach

A new module, `src/kit.ts`, becomes the single kit adapter that the architecture checklist asks for. It finds the kit folder next to the compiled server inside the installed package, checks that the four bundle items are there, finds a `bash`, runs `bin/jsdd version --json`, and compares the reported version with the one in `kit-pin.json`. That file now ships in the package, so the pin stays the only place a kit version is stated (DEC-14). `src/server.ts` runs this check synchronously before `serveStdio`. On any failure it writes one message to stderr and exits with code 1, so no request is ever read or answered.

Tests copy the built package (`dist/`, `package.json`, `kit-pin.json`, `kit/`) into a temp folder, change one thing per case, and start the copied server. This exercises the real lookup, with no test-only override in the server. Two scripts drive MCP Inspector in CI: `scripts/inspector-gate.mjs` runs `tools/list --strict` on both eras against the built server, and `scripts/check-legacy-elicitation.mjs` runs a form elicitation round trip on a 2025-11-25 connection against a fixture server.

## Constitution check

| Article | How the plan complies |
| --- | --- |
| P1 One rule source | The server checks only that the kit version equals the pin. That is the startup guard P2 requires, not an SDD rule. No `bin/jsdd` rule is reimplemented. |
| P2 Pinned public kit | The kit is used only through `bin/jsdd version --json`. Startup exits with a clear message when the version differs from the pin. The pin file ships in the package and stays the only source of the version (DEC-14). `check-kit-version-source.mjs` still guards that. |
| P3 Stateless processes | The check keeps nothing in memory that a later session needs. It runs again on every start. |
| P4 Client-neutral | Messages name `jsdd-mcp`, the kit, `bash`, Git Bash and `jq`. They never name a client. Served skills are untouched (none are served yet). |
| 1 Happy path first | No override, no retry, no caching of the version. Skills, tools and the Milestone 1 client checks stay in their own specs. |
| 2 Tests prove ACs | Every AC maps to a test or a CI script (Test strategy). |
| 3 Small increments | 7 tasks, each about one commit. |
| 4 Specs are living | No spec change was needed while planning. |
| 5 Decisions written down | Decisions table below. None settles an ND or needs a DEC row. |
| 6 Verify current docs | Checked 2026-12-12. SDK 2.5.0: from its shipped `.d.ts`, `inputRequired` on a 2025-era request is fulfilled by the default-on legacy shim, and `elicitInput` is deprecated. Inspector 2.19.0 is the current `latest` (npm, GitHub releases); its CLI and `mcpdo` pages on modelcontextprotocol.io give the flags below. Both Inspector flows were run locally against scratch servers before writing this plan (see Design). |
| Single kit adapter | `src/kit.ts` is the only code that spawns `bin/jsdd`. `server.ts` calls it. |

## Design

### Layout changes

```
src/kit.ts                         new: the kit adapter (paths, bundle check, bash lookup, run, version check)
test/kit.test.ts                   new: unit tests for findBash, missingBundleItems, evaluateKit, the script path
src/server.ts                      runs the startup check, then serveStdio
package.json                       files: [dist, kit, kit-pin.json]; scripts gate:inspector, check:elicitation, test:inspector
test/kit-startup.test.ts           new: startup cases on a copied package
test/server.test.ts                adds the stdout-purity assertion
test/helpers/package-copy.ts       new: copy the built package into a temp folder (used by tests only)
fixtures/elicit-server.ts          new: test-only server with one tool that asks a form question
fixtures/no-elicit-server.ts       new: the same tool answering without asking, to prove the check can fail
test/inspector.check.ts            new: failure paths of both Inspector scripts; outside the npm test glob, run by npm run test:inspector
scripts/inspector-gate.mjs         new
scripts/check-legacy-elicitation.mjs new
.github/workflows/ci.yml           new job `inspector` (both scripts), added to ci-ok
README.md                          Develop: the two new checks, and the startup failure messages
```

### Kit adapter (`src/kit.ts`)

- `packageRoot()`: the folder above the compiled `dist/`, found from `import.meta.url`. `kitRoot()` is `<packageRoot>/kit`. Nothing reads `PATH`, the working folder, or an environment variable to find the kit (R1).
- `missingBundleItems(kitRoot)`: returns which of `skills/`, `bin/jsdd`, `templates/`, `starters/` are missing (R4). Folders must be folders and `bin/jsdd` a file.
- `findBash(env, platform, isFile = fs-based)`: returns a path or `undefined` (R5). It uses `path.win32` when `platform` is `win32` and `path.posix` otherwise, and checks candidates only through `isFile`, so unit tests pass a fake file set and cover the Windows logic on every OS.
  - On macOS and Linux: the first `bash` on `PATH`.
  - On Windows: the first `bash.exe` on `Path`/`PATH` that is not under `%SystemRoot%\System32` or `WindowsApps` (those launch WSL, not Git Bash). If none, find `git.exe` on the path and try `<git>\..\..\bin\bash.exe`, since a default Git for Windows install puts only `Git\cmd` on the path.
  - The lookup is a plain path search in Node, so it spawns nothing.
- `runJsdd(args)`: `spawnSync(bash, [<kit>/bin/jsdd, ...args], { encoding: 'utf8', timeout: 30_000 })`, with the script path written with forward slashes on Windows. `bin/jsdd` finds its own folder from `${0%/*}`, so a backslash path would point its `templates/` and `starters/` at the wrong folder for every later tool. A unit test checks the path the adapter builds has no backslash with the child's stdout captured, so nothing reaches the server's own stdout (R7). Returns status, stdout and stderr.
- `pinnedVersion()`: reads `version` from `<packageRoot>/kit-pin.json`.
- `evaluateKit(facts)`: a pure function. It takes what the runner found (`missing`, `bash`, the `bin/jsdd` result, the pinned version) and returns `{ ok: true, version }` or `{ ok: false, message }`. Unit tests cover every message through it. `checkKit()` is the thin runner that gathers those facts and calls it. The steps, in order:
  1. Missing bundle items: `jsdd-mcp: the bundled kit is incomplete: missing <items> in <kitRoot>. Reinstall jsdd-mcp, or rebuild it with npm run build.`
  2. No bash: `jsdd-mcp: bash is required to run the bundled kit, and none was found on PATH. On Windows, install Git for Windows (Git Bash).`
  3. `bin/jsdd` exits non-zero, times out, or prints no JSON with a string `data.version`: `jsdd-mcp: could not read the bundled kit version (bin/jsdd version --json <exit N | timed out | gave no version>):` followed by the last 20 lines of its stderr (or stdout when stderr is empty). A missing `jq` lands here, with the kit's own "JSON output needs jq" line in the tail (R6).
  4. Version differs: `jsdd-mcp: the bundled kit is version <found>, but this jsdd-mcp was built for kit <pinned>. Reinstall jsdd-mcp, or rebuild it with npm run build.` (R3)

### Server entry (`src/server.ts`)

```ts
const kit = checkKit();
if (!kit.ok) {
  process.stderr.write(kit.message + '\n');
  process.exitCode = 1; // no process.exit(): stderr is a pipe, and on macOS pipe writes are async
} else {
  serveStdio(() => new McpServer({ name, version }));
}
```

The check is synchronous and runs before `serveStdio` touches stdin, so a failing start answers nothing (R2 to R6). A passing start serves both eras as before (R7).

### Startup tests (`test/kit-startup.test.ts`)

`package-copy.ts` copies `dist/`, `package.json`, `kit-pin.json` and `kit/` into a temp folder and links the repository's `node_modules` into it (a directory junction on Windows, which needs no admin rights). Each case starts `<copy>/dist/server.js` with stdin open, sends a 2025-era `initialize` request (the version-mismatch case also runs once with a 2026-07-28 `server/discover`, matching AC-3's wording), waits for exit or a reply, and checks the exit code, that stdout is empty, and the stderr text.

| Case | Change to the copy | Expect |
| --- | --- | --- |
| passes from another folder | started with `cwd` set to a decoy folder holding a fake `kit/bin/jsdd` that reports `9.9.9`, and with `<decoy>/kit/bin` first on `PATH` | answers `initialize`; no exit (AC-1 in-repo part) |
| version mismatch | `kit/bin/jsdd` replaced by a script printing the JSON shape with `data.version` `0.0.0-other` | exit 1, stdout empty, stderr names `0.0.0-other`, the pinned version and "Reinstall" (AC-3) |
| each item missing | remove `skills/`, `bin/jsdd`, `templates/`, `starters/` in turn | exit 1, stdout empty, stderr names the item (AC-4) |
| no bash | `PATH` (and `Path`) set to an empty folder; the server is started with `process.execPath`, so `node` needs no `PATH` entry | exit 1, stdout empty, stderr says bash is required and names Git Bash (AC-5) |
| jsdd fails | fake `bin/jsdd` writing ten numbered lines to stderr and exiting 3 | exit 1, stderr has "exit 3" and the last line (AC-6) |
| no version | fake `bin/jsdd` printing `not json` | exit 1, stderr says it gave no version and includes `not json` (AC-6) |

Fake scripts carry `// kit-version-check: allow` where a version appears on the line, so the DEC-14 scanner stays green. The fake versions are obviously not kit releases.

### Stdout purity (`test/server.test.ts`)

The test spawns the server itself and hands the SDK client a small transport over the child's stdin and stdout, written in the test: it splits stdout into lines, keeps a copy of each, and passes each parsed message to the client. After the connection and `close()`, it asserts every kept line parsed as a JSON-RPC 2.0 message (AC-2). The existing name, version and exit-code assertions stay. Today's code already passes this, so it is a guard against later regressions (for example a `console.log` in the adapter), not proof of new behavior.

### Packaged run (AC-1)

`scripts/check-package.mjs` already installs the packed package into a clean folder. It gains one step: write a decoy `kit/bin/jsdd` reporting another version into the install folder, put a decoy `bash`-runnable `jsdd` first on `PATH`, start `node node_modules/jsdd-mcp/dist/server.js` from there, send `initialize`, and expect a reply with the server's name. This also proves that `kit-pin.json` is in the package, since the check reads it at startup.

### Inspector gate (R8)

`scripts/inspector-gate.mjs [--server <command…>]` runs, for each era, Inspector 2.19.0's CLI against the server (default `node dist/server.js`). The target comes first, then the Inspector's flags:

```
npx --yes @modelcontextprotocol/inspector@2.19.0 --cli node dist/server.js --protocol-era <legacy|modern> --method tools/list --strict --connect-timeout 60000
```

Any non-zero exit fails the gate (the CLI uses 1 for a catch-all failure, 4 for unreachable, and 6 for a strict schema error). The script names the failing era. It sets `MCP_INSPECTOR_SECRET_STORE=memory` to keep the CLI from writing a secret file on CI.

Tried locally on 2026-12-12: the current server passes on both eras with `{"tools":[]}`, even though it declares no `tools` capability, and `node -e ""` as the target exits 1. So the skeleton needs no capability change for the gate.

### Legacy elicitation check (R9)

`fixtures/elicit-server.ts` is a test-only server on the project's SDK with one tool, `ask`. On first entry it returns `inputRequired({ inputRequests: { name: inputRequired.elicit({ message, requestedSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } }) } })`. On re-entry it reads the accepted content and returns `hello <name>` as text. On a 2025-era connection the SDK's legacy shim turns this into a real `elicitation/create` request to the client.

`scripts/check-legacy-elicitation.mjs [--server <command…>]` drives the fixture with Inspector's `mcpdo` (the second bin of `@modelcontextprotocol/inspector@2.19.0`, run with `npx --yes -p <pkg> mcpdo`). It uses a private daemon in a short temp folder (`MCP_INSPECTOR_DAEMON_DIR`; Unix socket paths are limited to about 104 bytes) and `MCP_INSPECTOR_SECRET_STORE=memory`. The steps, each with `--format json`:

1. `mcpdo connect @fx --era legacy --elicit form -- node fixtures/elicit-server.ts`
2. `mcpdo @fx connections/show fx`: expect `protocolEra` `legacy` and `protocolVersion` `2025-11-25`. Neither tool can pin the revision; this asserts the one negotiated.
3. `mcpdo @fx tools/call ask`: expect an `elicitationPending` object with `mode` `form` and `origin` `server-request`. That origin is a real `elicitation/create` request sent to the client, which is what the shim must produce on a 2025 connection.
4. `mcpdo elicitation/respond <elicitationId> name:=jsdd`: expect the tool result, with text `hello jsdd`. The server saw the answer.
5. In a `finally`: `mcpdo disconnect fx` and `mcpdo daemon stop`, then remove the temp folder.

Any non-zero exit or unexpected JSON fails the script, naming the step. This exact sequence ran locally on 2026-12-12 against a scratch fixture of the same shape, with each step's output as described. `mcpdo` is marked experimental, and its exit codes are not documented; locally it exits 0 on success and 1 for an unknown elicitation id.

### CI

A new `inspector` job (ubuntu-latest, macos-latest and windows-latest, Node 26, the Inspector's floor as in spec 004; DEC-16 asks for Inspector in CI on all three) runs `npm ci`, `npm run build`, `npm run gate:inspector`, `npm run check:elicitation`, then `npm run test:inspector`. `ci-ok` gains `inspector` in `needs` and its checks. Both scripts call `npx.cmd` with `shell: true` on Windows, as `verify-skills.mjs` does. The startup tests run in `npm test` on all three OSes.

## Requirement coverage

| Requirement | Covered by |
| --- | --- |
| R1 | `kitRoot()` from the package location only; `files` adds `kit-pin.json`; `check-package.mjs` decoy step |
| R2 | `checkKit()` called before `serveStdio`; `runJsdd(['version', '--json'])` |
| R3 | `checkKit()` step 4 |
| R4 | `missingBundleItems()`, `checkKit()` step 1 |
| R5 | `findBash()`, `checkKit()` step 2 |
| R6 | `checkKit()` step 3, with the stderr tail |
| R7 | `serveStdio` unchanged after a pass; child stdout captured |
| R8 | `scripts/inspector-gate.mjs`; `inspector` CI job |
| R9 | `fixtures/elicit-server.ts`; `scripts/check-legacy-elicitation.mjs`; `inspector` CI job |

## Decisions

| # | Decision | Alternatives | Why |
| --- | --- | --- | --- |
| D1 | Ship `kit-pin.json` in the package and read the pinned version from it at startup | generate a version constant into `dist/` at build time; compare `kit/.pin-sha256` | Keeps one file stating the version (DEC-14) with no generated copy. The sha256 stamp can't be compared with what `bin/jsdd` reports. |
| D2 | Run the check synchronously before `serveStdio`, exit code 1 for every failure, set through `process.exitCode` so the message is flushed | start and answer every request with an error; distinct exit codes per failure | The spec says the server refuses to start. Clients show a failed start, and the message says which failure it was, so one code is enough. |
| D3 | Tests copy the built package and change the copy | an environment variable or option that points the server at another kit | An override would be a second way to find the kit, against R1, and would ship in the product. |
| D4 | Windows bash lookup: `PATH` first, skipping System32 and WindowsApps, then `<git>\..\..\bin\bash.exe` | `bash` on PATH only; an environment variable naming bash | The System32 `bash.exe` launches WSL, which can't run against Windows paths. A default Git for Windows install puts only `Git\cmd` on the path. An env variable is an extra knob no requirement asks for. |
| D5 | The elicitation fixture uses `inputRequired(...)`, relying on the SDK's legacy shim | `ctx.elicitInput` | `elicitInput` is deprecated and throws on 2026-era requests (SDK 2.5.0 `.d.ts`). The shim is what Phase 1 tools will rely on, so it is what the check must prove. |
| D6 | Inspector checks run on Linux, macOS and Windows, on Node 26 | Linux only | DEC-16 asks for Inspector scripted in CI on all three. The Inspector needs Node 26.12.1 or later, so the job uses Node 26 only. |
| D7 | `bin/jsdd` run with a 30 s timeout | no timeout | A hung script would hang the client's server start with no message. 30 s is far above the ~0.1 s it takes, even in Git Bash on Windows. |

## Test strategy

| Acceptance criterion | Verified by (unit, integration, e2e, manual) |
| --- | --- |
| AC-1 | integration: `test/kit-startup.test.ts` "passes from another folder" (decoy kit in `cwd` and on `PATH`); e2e: `npm run check:package` decoy step on the installed package, in the `package` job on each OS |
| AC-2 | integration: `test/server.test.ts`, every supported revision, with the stdout-purity assertion |
| AC-3 | integration: `test/kit-startup.test.ts` "version mismatch" |
| AC-4 | integration: `test/kit-startup.test.ts` "each item missing", one subtest per item; unit: `test/kit.test.ts` `missingBundleItems` |
| AC-5 | integration: `test/kit-startup.test.ts` "no bash"; unit: `test/kit.test.ts`, `findBash` with a fake file set on a Windows-shaped path list skips System32 and WindowsApps and finds bash next to git |
| AC-6 | integration: `test/kit-startup.test.ts` "jsdd fails" and "no version"; unit: `test/kit.test.ts` `evaluateKit` messages |
| AC-7 | e2e: `npm run gate:inspector` in the `inspector` job, both eras; the script's failure path is proven by running it once against a command that is not an MCP server (`node -e ""`) in `test/inspector.check.ts`, run by `npm run test:inspector` in the `inspector` job; it is kept out of `npm test` because it downloads the Inspector |
| AC-8 | e2e: `npm run check:elicitation` in the `inspector` job; the script fails against `fixtures/no-elicit-server.ts`, whose `ask` tool answers without eliciting, proven in the same opt-in test file |

## Risks and unknowns

- **`mcpdo` is experimental.** Its output shape could change in a later Inspector release. The version is pinned exactly, and a bump re-runs the check. Its daemon has not been tried on a Windows runner (named pipes there). The Windows leg is the first proof; if `mcpdo` fails there for reasons outside this project, T7 records a Deviation and an amendment to DEC-16 is put to the owner, not made silently.
- **Windows bash lookup** runs only in CI. The unit test with a fake file set on a Windows-shaped path list covers the logic on every OS. The no-bash case on the Windows runner proves the failure path; the `test` job proves the found path.
- **Directory junctions** for `node_modules` in the package copy are untested on the Windows runner. If they fail, the copy runs `npm ci --omit=dev` offline from the npm cache, and the task records a Deviation.
- **Startup time.** The check adds one `bash` spawn, about 0.1 s on macOS and Linux and a few hundred ms in Git Bash. That is within any client's start timeout.
- **`jq` missing** is reported through the kit's own message in the stderr tail, not by a separate check. That keeps the kit's runtime needs stated in one place (kit request #50).

## Deviations

| Task | Change | Why |
| --- | --- | --- |
| T7 (A1/G1) | The CI `inspector` job has no separate `npm run build` step. | `gate:inspector`, `check:elicitation` and `test:inspector` each run `npm run build` first (T1's `package.json` scripts), so a separate step would only build twice. |
| T1 (A1/G3) | `runJsdd` takes `(bash, kit, args)`, not `(args)`. | `checkKit` already found `bash` and the kit folder; passing them keeps `runJsdd` free of lookups and lets later tools reuse what startup found. `src/kit.ts` is still the only module that runs `bin/jsdd`. |
| T8 (A1/G4) | The nested run of `test/kit-startup.test.ts` drops `NODE_TEST_CONTEXT` from its environment, uses `--test-reporter=spec`, and asserts `ℹ pass 10` in its output (changed in A2: at least one test passed, and no test failed, skipped or todo; see A2-2). | The outer test runner sets `NODE_TEST_CONTEXT`, and with it the nested `node --test` skipped its tests and still exited 0, so the first version of the check passed without running them. The fixed reporter keeps the count line the same on every Node line. Checked: without `after(cleanup)` the test now fails with "temp folder left empty". |

## Amendments

### A1 · Verify round 1 (2026-12-12)

Source: verify-report.md round 1, approved by JoDi27, 2026-12-12.

| Gap | Action | Became |
| --- | --- | --- |
| G1 | Record a Deviation (option a) | Deviations row A1/G1 |
| G2 | Move to BACKLOG.md (option a) | BACKLOG.md "Next": a clear startup message when `kit-pin.json` is missing or unreadable |
| G3 | Record a Deviation | Deviations row A1/G3 |
| G4 | Fix the code (option a): remove the startup tests' temp folders | T8 |

#### Decisions

| # | Decision | Alternatives | Why |
| --- | --- | --- | --- |
| A1-1 | G1: Deviation (a) | add a build step (b) | Chosen by JoDi27. Each script builds first. |
| A1-2 | G2: BACKLOG.md (a) | widen R4 and fix (b) | Chosen by JoDi27. No R covers `kit-pin.json`, and it always ships in the package. |
| A1-3 | G4: fix the tests (a) | BACKLOG.md (b) | Chosen by JoDi27. |

#### Design

- **Temp folder cleanup.** `test/helpers/package-copy.ts` keeps a list of every folder it creates. `copyPackage()` adds the copy right after `mkdtempSync`, before copying and linking, so a copy that fails partway is still removed. A new `tempDir(prefix)` makes any other folder a test needs and adds it. A new `cleanup()` removes every folder on the list:
  1. For a package copy, `lstatSync(<copy>/node_modules)`: when `isSymbolicLink()` is true (libuv reports Windows junctions as symlinks), `unlinkSync` it, which removes the link without touching its target. `ENOENT` is ignored, since the copy may have failed before the link was made. A real folder (the `npm ci` fallback in Risks) is left to the next step.
  2. `rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })`. The retries cover Windows `EBUSY`/`EPERM` from a handle still closing. If a folder still can't be removed, `cleanup()` writes its path and error to stderr and goes on, so a stuck folder never fails the test file.
- `test/kit-startup.test.ts` makes its decoy and empty-PATH folders with `tempDir` and calls `cleanup` from an `after()` hook.
- **Check.** `test/package-copy.test.ts` (new) proves both halves of G4:
  - Helper: it creates a copy and a `tempDir` folder, calls `cleanup()`, and asserts both folders and the copy's `node_modules` link are gone, while a file inside the repository's `node_modules` (`@modelcontextprotocol/server/package.json`) is still there. A removal that followed the link would have emptied that folder.
  - Startup tests: it runs `node --test test/kit-startup.test.ts` as a child process with `TMPDIR`, `TEMP` and `TMP` all set to a fresh folder (what `os.tmpdir()` reads), and asserts the child passed and left that folder empty. Then it removes the folder.

#### Test strategy

| Acceptance criterion | Verified by |
| --- | --- |
| AC-1, AC-3 to AC-6 | `test/kit-startup.test.ts`, unchanged in what it asserts; it now cleans up after itself. This is a regression guard. |
| (G4) | `test/package-copy.test.ts` (new): the helper removes copies, temp folders and the copy's link while a file inside the repository's `node_modules` survives; a child run of `test/kit-startup.test.ts` with its own temp folder leaves it empty. |

#### Risks

- **Following the link.** The helper unlinks the copy's `node_modules` link before removing the copy, so how `rmSync` treats links in Node 22, 24 or 26 doesn't matter. The test asserts a file inside the repository's `node_modules` survives, on all three OSes in CI.
- **Windows file locks.** `rmSync` retries; a folder that still can't be removed is reported, not thrown, so the suite stays green and the leak is visible in the log.

### A2 · Verify round 2 (2026-12-12)

Source: verify-report.md round 2, approved by JoDi27, 2026-12-12.

| Gap | Action | Became |
| --- | --- | --- |
| G5 | Fix the code (option a): `test/kit.test.ts` removes its temp folders | T9 |

#### Decisions

| # | Decision | Alternatives | Why |
| --- | --- | --- | --- |
| A2-1 | G5: fix the tests (a) | BACKLOG.md (b) | Chosen by JoDi27. The file is this spec's work, and the pattern from A1 is already built. |
| A2-2 | The child-run check covers both test files with one helper, and asserts at least one test passed and none failed, instead of an exact count | an exact count per file | An exact count breaks every time a test is added. "Passed at least one, failed none" still catches a nested run that skips its tests, which is the hole the T8 Deviation records. |

#### Design

- **`test/kit.test.ts`** makes its bundle and pin folders with `tempDir` from `test/helpers/package-copy.ts` (the `jsdd-kit-` and `jsdd-pin-` prefixes stay), and registers `after(cleanup)`. The `no-such-kit-folder` path is never created, so it needs nothing.
- **`test/package-copy.test.ts`**: the child-run test becomes a helper, `runLeavesTempEmpty(file)`, used once for `test/kit-startup.test.ts` and once for `test/kit.test.ts`. Each run has its own fresh `TMPDIR`/`TEMP`/`TMP`, no `NODE_TEST_CONTEXT`, and `--test-reporter=spec`. It asserts exit 0, `ℹ pass N` with N ≥ 1 (matched as `/ℹ pass [1-9]\d*\b/`, so `pass 0` fails), `ℹ fail 0`, `ℹ skipped 0` and `ℹ todo 0`, an empty temp folder, and that the marker file in the repository's `node_modules` survives (changed in A2: the exact `pass 10` is gone).

#### Test strategy

| Acceptance criterion | Verified by |
| --- | --- |
| AC-4, AC-5, AC-6 | `test/kit.test.ts`, unchanged in what it asserts; it now cleans up after itself. Regression guard. |
| (G5) | `test/package-copy.test.ts`: a child run of `test/kit.test.ts` leaves its temp folder empty. T9's test-first step shows it failing before the fix. |

#### Risks

- None new. Folder removal goes through the A1 helper, whose Windows behavior CI covers.

