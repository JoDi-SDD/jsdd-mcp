# 004 · Plan: Repository layout, build, test command, and CI

## Approach

The repository becomes a single npm package at its root, `jsdd-mcp`, written in TypeScript and compiled with `tsc` to `dist/`. The build script runs `scripts/fetch-kit.mjs` first: it reads `kit-pin.json`, downloads the release tarball, checks its sha256, and unpacks it into a gitignored `kit/` folder. Then `tsc` compiles the server. The server is the smallest `McpServer` behind the SDK's `serveStdio`. It serves both protocol eras and has no tools yet.

Tests use Node's built-in runner, with `.ts` test files run through type stripping, so no test framework is needed. They cover the kit fetch against a local HTTP server, and the empty server over stdio in both eras. Two scripts cover the packaging checks spike 002 asked for:

- `scripts/check-package.mjs` packs the package, installs it, and runs the bundled `bin/jsdd`.
- `scripts/verify-skills.mjs` runs the MCP Inspector skill verifier against a fixture server built on `loadSkills`.

One GitHub Actions workflow runs the build, the tests, and both checks on macOS, Linux, and Windows with Git Bash, across Node 22, 24, and 26. The owner then marks these jobs as required on `main`.

## Constitution check

| Article | How the plan complies |
| --- | --- |
| P1 One rule source | No rule is checked. The packaging check only runs `bin/jsdd version --json` and compares the version it reports. |
| P2 Pinned public kit | The build uses the release tarball named in `kit-pin.json`, checked by sha256, and nothing else from the kit. DEC-14 makes the pin the only place a kit version is stated. The startup check itself is Phase 1 (FR-KIT-02). |
| P3 Stateless processes | The empty server holds no state. |
| P4 Client-neutral | The server is named `jsdd-mcp`. No code, test name, or output names a client. The fixture serves the bundled `skills/` exactly as they come. |
| 1 Happy path first | Only what the Phase 0 exit criteria need. No tools, no startup check, no publishing. |
| 2 Tests prove ACs | Every AC maps to a test, a script, or a recorded CI run (Test strategy). |
| 3 Small increments | 9 tasks, each about one commit. |
| 4 Specs are living | Planning found two spec fixes, both recorded in its changelog: R4 and AC-4 no longer assume an initialize handshake, and AC-9 is narrowed to code and config. |
| 5 Decisions written down | DEC-14 settles ND-04. The local decisions are in the table below. |
| 6 Verify current docs | Versions below were checked on 2026-12-12 against the npm registry, the SDK v2 docs, the Inspector CLI README, Node's schedule.json, and the runner-images readmes. |
| Single kit adapter | Not touched yet: the server doesn't call `bin/jsdd`. The packaging check is a CI script, not server code. The adapter comes in Phase 1. |

## Design

### Layout

```
package.json          name jsdd-mcp, type module, engines, exact deps, scripts, files: [dist, kit]
package-lock.json
tsconfig.json         strict, NodeNext, outDir dist, rootDir src, allowImportingTsExtensions + rewriteRelativeImportExtensions
kit-pin.json          unchanged: the only place the kit version is stated (DEC-14)
src/server.ts         empty server: serveStdio(() => new McpServer({ name: 'jsdd-mcp', version }))
scripts/fetch-kit.mjs fetch, verify, unpack the pinned kit into kit/
scripts/check-package.mjs
scripts/verify-skills.mjs
scripts/check-node-lines.mjs
scripts/check-kit-version-source.mjs
scripts/check-kit-contents.mjs   the real kit/ holds skills/, bin/jsdd, templates/, starters/ and matches the pin
scripts/check-docs.mjs
tsconfig.test.json    noEmit, includes test/, fixtures/, scripts/ so typecheck covers them
test/fetch-kit.test.ts
test/server.test.ts
test/check-package.test.ts
fixtures/skills-server.ts   loadSkills('kit/skills') + attach, for the verifier only (outside test/ so the runner never picks it up)
.github/workflows/ci.yml
kit/  kit.tmp/  dist/  node_modules/  *.tgz   gitignored
```

### Versions (checked 2026-12-12)

| Package or tool | Version | Pin |
| --- | --- | --- |
| `@modelcontextprotocol/server` | 2.5.0 | exact (DEC-12; `skills.attach` is experimental) |
| `@modelcontextprotocol/client` | 2.5.0 | exact, devDependency (tests) |
| `typescript` | 7.0.2 | exact, devDependency |
| `@types/node` | the newest 22.x on the day of T1 | exact, devDependency (oldest supported line) |
| `@modelcontextprotocol/inspector` | 2.19.0 | exact, run with `npx --yes` in `verify-skills.mjs` |
| Node.js | 22, 24, 26 (the maintained LTS lines) | `engines: "^22.18.0 \|\| ^24.12.0 \|\| ^26.0.0"` |
| `actions/checkout`, `actions/setup-node` | v7 | major tag |

The `engines` floor of 22.18 is where type stripping is on by default; the SDK itself needs Node 20 or later. The Inspector needs Node 22.23.4, 24.22.1, or 26.12.1 or later, so the verifier job runs on Node 26 only.

### Scripts in package.json

| Script | Runs |
| --- | --- |
| `build` | `node scripts/fetch-kit.mjs && tsc` |
| `test` | `npm run build && node --test --test-reporter=spec "test/**/*.test.ts"` |
| `test:file` | `npm run build && node --test` (args name test files: `npm run test:file -- test/server.test.ts`) |
| `typecheck` | `tsc --noEmit && tsc -p tsconfig.test.json` |
| `check:kit` | `node scripts/check-kit-contents.mjs && node scripts/check-kit-version-source.mjs` |
| `check:docs` | `node scripts/check-docs.mjs` |
| `check:package` | `node scripts/check-package.mjs` |
| `verify:skills` | `node scripts/verify-skills.mjs` |
| `check:node-lines` | `node scripts/check-node-lines.mjs` |
| `prepack` | `npm run build` |

The test command (R10) is `npm test`. Its explicit glob means a missing pattern can't silently run zero tests; the test reporter's summary line shows the count, and T3's check confirms it is above zero on Node 22. All scripts are added in T1 (as `node -e "process.exit(1)"` placeholders where the target doesn't exist yet), so later tasks touch only their own files.

### Kit fetch (R2, R3)

`fetch-kit.mjs [--pin <file>] [--out <dir>]` uses only Node built-ins plus the system `tar`. The macOS and Linux runners have it, and so does Git Bash on Windows.

1. Read the pin. If `<out>/.pin-sha256` already matches the pin's sha256, stop, so repeated builds are offline.
2. Download `url` with `fetch` into a temp file, hashing it as it streams. A network error or a response that is not `ok` fails as in step 3, with `kit download failed: <url>: <status or error>`.
3. If the hash differs, exit 1 with `kit checksum mismatch: expected <a>, got <b>`. On any failure, delete the temp file, `<out>.tmp`, and any existing `<out>`, so a pin bump over an old build (S3) never leaves the old bundle in place.
4. Unpack into `<out>.tmp`, write `.pin-sha256`, remove the old `<out>`, and rename `<out>.tmp` to `<out>`. A failed run never leaves a partial `kit/`.

The tests pass `--pin` and `--out` and serve a tarball they build themselves from a local `node:http` server, so the test suite needs no network. Cases: a good tarball unpacks; a checksum mismatch over an existing `<out>` leaves no `<out>`; a 404 leaves no `<out>` and names the URL and status; a second run with a matching `.pin-sha256` makes no request.

### Empty server (R4)

`src/server.ts` reads its own name and version from `package.json` and calls `serveStdio` with the default `legacy: 'serve'`. A 2025-era client gets the `initialize` handshake and a 2026-07-28 client gets `server/discover`. Logs go to stderr only.

`test/server.test.ts` starts `dist/server.js` with `StdioClientTransport` and connects once per protocol revision the SDK supports, read from the SDK's exported list of supported versions rather than hard-coded:

- 2025-era revisions use the legacy handshake with that revision requested, and assert `getProtocolEra() === 'legacy'`.
- 2026-07-28 uses `versionNegotiation: { mode: { pin: '2026-07-28' } }` and asserts `'modern'`.

Each connection asserts `getServerVersion()` and checks that the child exits with code 0 once the client closes. If the SDK exports no such list, the test names the revisions explicitly and the task records a Deviation.

### Packaging check (R6)

`check-package.mjs` does the following:

1. Runs `npm pack` into a temp folder.
2. Runs `npm init -y` and `npm install <tarball>` in a second temp folder.
3. Runs `bash node_modules/jsdd-mcp/kit/bin/jsdd version --json`.
4. Parses `data.version` and compares it with the version in the pin (`--pin <file>`, default `kit-pin.json`).

It exits 1 on any mismatch or missing file. `test/check-package.test.ts` runs it with a pin whose version differs and expects exit 1, so the failure path is proven.

### Skill verifier (R7)

`fixtures/skills-server.ts` loads `kit/skills` with `loadSkills` from `@modelcontextprotocol/server/ext/skills/node`, attaches it, and serves it over stdio. Type stripping runs it directly.

`verify-skills.mjs` runs `npx --yes @modelcontextprotocol/inspector@2.19.0 --cli --connect-timeout 60000 node fixtures/skills-server.ts --method skills/list --verify --require-digests` and exits with the Inspector's exit code. Code 0 means verified. Code 7, 8, 9, 13, or 14 means a failure.

### CI (R5, R8)

`.github/workflows/ci.yml` runs on `pull_request` and on pushes to `main`, with `defaults.run.shell: bash`, so Windows uses Git Bash.

| Job | Matrix | Steps |
| --- | --- | --- |
| `test` | os: ubuntu-latest, macos-latest, windows-latest × node: 22, 24, 26 | checkout, setup-node, `npm ci`, `npm run typecheck`, `npm test`, `npm run check:kit`, `git status --porcelain` must be empty |
| `package` | the same os × node: 26 | `npm ci`, `npm run check:package` |
| `skills` | ubuntu-latest × node 26 | `npm ci`, `npm run build`, `npm run verify:skills` |
| `ci-ok` | ubuntu-latest | `needs: [test, package, skills]`, `if: always()`; fails unless every needed job succeeded |

R5 requires every OS to block merging. Only `ci-ok` is a required check on `main`, so dropping or adding a Node line never changes the branch rules. The owner sets this in the branch rules, because it is a repository setting. `check-node-lines.mjs` reads Node's `schedule.json` and fails if `engines` or the `test` matrix differs from the LTS lines still under maintenance today. It needs the network, so it runs at verify time, not in `npm test`. A scheduled reminder to drop lines at end of life is in BACKLOG.md "Next".

### Single kit-version source (R9)

`check-kit-version-source.mjs` searches `package.json`, `src/`, `scripts/`, `test/`, `fixtures/`, and `.github/` for kit-shaped version references: the release asset name (`jsdd-core-v`), the kit's release URL, and a semver or `v`-tag on the same line as `kit` or `jsdd`. It fails if it finds one anywhere other than `kit-pin.json`. It does not match bare version strings, so a dependency that happens to share the number is not a false positive. The fixture tarball in `test/fetch-kit.test.ts` uses an obviously fake version (`0.0.0-test`) in a line the script allows by an explicit marker. It runs in CI through `check:kit`.

### Docs (R1, R10)

- The README gets a "Develop" section with requirements (Node 22.18+, bash, `jq`, and Git Bash on Windows) and the `npm ci`, `npm run build`, and `npm test` commands. `bin/jsdd`'s header says `jq` is needed for JSON output.
- The constitution's "Test command" becomes `npm test`.
- CHANGELOG gets a line under Unreleased.

## Requirement coverage

| Requirement | Covered by |
| --- | --- |
| R1 | `build` and `test` scripts; README "Develop"; CI runs the same commands |
| R2 | `scripts/fetch-kit.mjs`; `package.json` `files` includes `kit`; `.gitignore` |
| R3 | `fetch-kit.mjs` checksum step and atomic rename |
| R4 | `src/server.ts` with `serveStdio`, both eras |
| R5 | `ci.yml` `test` job on three OSes; required checks on `main` |
| R6 | `scripts/check-package.mjs`; `package` job |
| R7 | `fixtures/skills-server.ts` (path corrected in A1), `scripts/verify-skills.mjs`; `skills` job |
| R8 | `engines`; the `test` matrix; `check-node-lines.mjs` |
| R9 | DEC-14; `check-kit-version-source.mjs` |
| R10 | constitution "Project specifics" |

## Decisions

| # | Decision | Alternatives | Why |
| --- | --- | --- | --- |
| D1 | Supported kit range: one version, from `kit-pin.json` (DEC-14, settles ND-04) | semver range in `package.json` | Chosen by the owner, 2026-12-12. Only the bundled kit is ever tested. |
| D2 | Test runner: `node --test` with type stripping | vitest 5.1.2 | No extra dependency. Every supported Node line strips types by default. The code avoids enums and parameter properties. Switch if mocking or watch mode is needed. |
| D3 | Build: `tsc` (TypeScript 7.0.2) to `dist/` | run `.ts` from the package with type stripping; a bundler | Node doesn't strip types under `node_modules`, so the published package needs JS. `tsc` adds nothing extra. |
| D4 | Kit fetch in a Node script using the system `tar` | a bash script with curl and sha256sum; an npm tar library | Node's `fetch` and `crypto` behave the same on every OS. macOS has `shasum`, not `sha256sum`. `tar` is on all three runners, so no dependency is needed. |
| D5 | Server entry: `serveStdio` with legacy clients served | `StdioServerTransport` with `connect` | The current SDK docs say `serveStdio` replaces the transport wiring and serves both eras from one binary. |
| D6 | The required check is set by the owner in the repository's branch rules | rules managed in a workflow | It's a one-off setting, and changing repository settings is the owner's call. |
| D7 | The verifier runs on one job (ubuntu, Node 26) | all OSes | It checks the served bytes, which are the same on every OS. The Inspector needs a Node 26.12.1 floor. The `package` job already runs the bundled script on every OS. |
| D8 | One aggregate `ci-ok` job is the only required check | each matrix leg required | Required check names follow the matrix, so dropping a Node line would leave a required check that never reports and blocks every merge. |
| D9 | No scheduled Node-line job now | weekly `check:node-lines` | No R asks for it (Article 1). Moved to BACKLOG.md "Next". |

## Test strategy

| Acceptance criterion | Verified by (unit, integration, e2e, manual) |
| --- | --- |
| AC-1 | e2e: every CI `test` job starts from a fresh checkout and runs `npm ci`, `npm test` on macOS and Linux; evidence is the run link |
| AC-2 | integration: `test/fetch-kit.test.ts` "unpacks the bundle"; script: `check-kit-contents.mjs` checks the real `kit/` from the pin holds the four folders and its `.pin-sha256` matches; CI step: `git status --porcelain` empty after the build |
| AC-3 | integration: `test/fetch-kit.test.ts` "refuses a checksum mismatch" starts with an existing `<out>` and checks exit code, both hashes in stderr, and no `<out>` afterwards |
| AC-4 | integration: `test/server.test.ts`, one connection per supported revision, exit code 0 |
| AC-5 | e2e and manual: CI run on a pull request shows the three-OS jobs feeding `ci-ok`; branch rules on `main` list `ci-ok` as required (`gh api repos/JoDi-SDD/jsdd-mcp/rules/branches/main`) |
| AC-6 | e2e: `npm run check:package`, in the `package` job on each OS; integration: `test/check-package.test.ts` proves it fails on a version mismatch |
| AC-7 | e2e: `npm run verify:skills`, in the `skills` job |
| AC-8 | script: `npm run check:node-lines` |
| AC-9 | script: `check-kit-version-source.mjs`, in CI via `check:kit`; DEC-14 row and BACKLOG tick (written in this plan) |
| AC-10 | script: `npm run check:docs` checks the constitution names `npm test`; `npm test` passing |

## Risks and unknowns

- **Inspector stdio + `--verify`.** The README documents the two separately, so combining them is inferred. If `--require-digests` exits 9 on `loadSkills` output, the task drops the flag and records a Deviation.
- **Windows.**
  - `tar` from Git Bash with Windows paths, and `bash` on PATH for `check-package.mjs`, are untested.
  - `python3` may be missing in Git Bash, which is fine because nothing here uses it.
  - First CI run is the proof. Windows being required from day one (owner's answer) means a Windows failure blocks every merge until it is fixed.
- **TypeScript 7** has no programmatic API. Nothing here needs one.
- **`jq`** is a runtime requirement for anything calling `bin/jsdd --json`. It is listed in the README, and Phase 1's startup check should report its absence clearly. That point is noted for the skeleton spec, not built here.
- **Undocumented SDK details.** `StdioClientTransport` options (`cwd`, `env`) and the exact `loadSkills` types aren't in the docs; T3 and T5 read the shipped `.d.ts` of 2.5.0.
- **SDK churn.** `skills.attach` is experimental. The exact pin keeps it stable until a deliberate bump.

## Deviations

| Task | Change | Why |
| --- | --- | --- |
| T3 | The test reads the 2025-era revisions from the SDK's `SUPPORTED_PROTOCOL_VERSIONS` but names `2026-07-28` explicitly. Exit code 0 is checked by spawning the server directly and closing its stdin, not through the client transport. | SDK 2.5.0 exports no list of 2026-era revisions. The client transport owns the child process and does not expose its exit code. |
| T1 (A1/G2) | `tsconfig.test.json` covers `src`, `test`, and `fixtures`, not `scripts/`. | The scripts are plain `.mjs`. Running them in tests and CI proves them, and type-checking JS would need `allowJs` and `checkJs` for little gain. |
| T2, T4 (A1/G3) | `fetch-kit.mjs` reads the whole download into memory, hashes it, then writes it into `kit.tmp/`, instead of streaming to a temp file. `check-package.mjs` writes a minimal `package.json` instead of running `npm init -y`. | The kit tarball is small, and the outcome (verify, then an atomic rename) is the same. Writing the file avoids one npm call per run. |
| T1 (A1/G4) | `package.json` has a `bin` entry (`jsdd-mcp` → `dist/server.js`) and package metadata (`description`, `license`, `repository`). | DEC-13 ships as `npx jsdd-mcp`, which needs `bin`. Keeping it now avoids removing and re-adding it. No tested behavior changes. |

## Amendments

### A1 · Verify round 1 (2026-12-12)

Source: verify-report.md round 1, approved by JoDi27, 2026-12-12.

| Gap | Action | Became |
| --- | --- | --- |
| G1 | Fix the code (option a): the kit-version scanner misses identifiers such as `JSDD_VERSION`, `KIT_VERSION`, `kitVersion` | T10 |
| G2 | Record a Deviation (option a) | Deviations row A1/G2 |
| G3 | Record Deviations, and correct the R7 coverage path | Deviations row A1/G3; Requirement coverage R7 corrected |
| G4 | Record a Deviation keeping `bin` (option a), and remove the unused `serverName` export | Deviations row A1/G4; T11 |

#### Decisions

| # | Decision | Alternatives | Why |
| --- | --- | --- | --- |
| A1-1 | G1: fix the scanner and test it (a) | move to BACKLOG.md (b) | Chosen by JoDi27. The scanner is the only lasting guard for DEC-14. |
| A1-2 | G2: Deviation (a) | type-check the `.mjs` scripts (b) | Chosen by JoDi27. |
| A1-3 | G4: keep `bin`, drop the export (a) | remove both (b) | Chosen by JoDi27. `npx jsdd-mcp` (DEC-13) needs `bin`. |

#### Design

- **Scanner (changed in A1).** `check-kit-version-source.mjs` takes `--root <dir>` (default: the repository root). A line names the kit when it holds `kit` or `jsdd` (lower, Title, or UPPER case):
  - at the start of a word or after `_` (`kit`, `KIT_VERSION`, `PINNED_KIT_VERSION`, `jsdd`),
  - or as a camelCase part after a lowercase letter (`pinnedKitVersion`, `myJsdd`),
  - followed by anything except `-mcp` (this package) or `-version-check` (the opt-out marker). So `kit-version`, `kit_version`, and `kitVersion` count.

  The line is flagged when it also holds a semver, quoted or not, with or without `v`. A word that merely contains the letters (`toolkit`) doesn't count. A false hit such as `kitchen 1.2.3` takes the opt-out marker.
- **Scanner test.** `test/check-kit-version-source.test.ts` writes a temp tree with a `kit-pin.json` and a `src/` file. It expects exit 1 for each of `JSDD_VERSION=v0.12.2`, `KIT_VERSION: 0.12.2`, `kit_version: 0.12.2`, `kit-version: 0.12.2`, `kitVersion = "0.12.2"`, `PINNED_KIT_VERSION=0.12.2`, `pinnedKitVersion = "0.12.2"`, and `jsdd 0.12.2`. It expects exit 0 for `"name": "jsdd-mcp", "version": "0.0.0"` on one line, for `toolkit 1.2.3`, and for a line carrying the opt-out marker.
  - Each fixture line in the test source carries `// kit-version-check: allow` as a trailing comment on that source line, outside the string written to the temp file.
  - The test also runs the scanner on the repository itself (no `--root`) and expects exit 0, so T10's check covers the repository scan.

#### Test strategy

| Acceptance criterion | Verified by |
| --- | --- |
| AC-9 | `test/check-kit-version-source.test.ts` (new): temp-tree cases plus the repository scan |
| AC-4 | `test/server.test.ts` after T11. This is a regression guard only: it passes before and after the removal, since nothing used the export. Importing `dist/server.js` to assert it exports nothing would start the server on the test's stdin. |

#### Risks

- A looser match may flag a real line in this repository. The scanner already allows an opt-out marker, and T10's test runs the repository scan.
