# 005 · Tasks: Server skeleton, bundled kit, and startup version check

## Tasks

- [x] **T1** Add the kit adapter with unit tests, and the package metadata → AC-4, AC-5
  - files: `src/kit.ts`, `test/kit.test.ts`, `package.json`
  - Unit tests first: `missingBundleItems` on temp folders (each item missing, `bin/jsdd` as a folder); `findBash` with a fake file set on a POSIX path list, and on a Windows-shaped path list where it skips `System32` and `WindowsApps` and falls back to `bin\bash.exe` next to `cmd\git.exe`; `pinnedVersion` reads `kit-pin.json`; every `evaluateKit` message; the `bin/jsdd` path the adapter builds has no backslash.
  - `package.json`: `files` adds `kit-pin.json`; scripts `gate:inspector` (`npm run build && node scripts/inspector-gate.mjs`), `check:elicitation` (`npm run build && node scripts/check-legacy-elicitation.mjs`), `test:inspector` (`npm run build && node --test test/inspector.check.ts`). They name scripts that later tasks create, and nothing runs them before T7 adds the CI job, so T5 to T7 never touch `package.json`.
  - check: `npm run test:file -- test/kit.test.ts`

- [x] **T2** Run the startup check before serving, with startup tests on a copied package → AC-1, AC-3, AC-4, AC-5, AC-6
  - files: `src/server.ts`, `test/helpers/package-copy.ts`, `test/kit-startup.test.ts`
  - Tests first: every case in the plan's "Startup tests" table. Each failing case asserts exit 1, empty stdout, and its stderr text.
  - check: `npm run test:file -- test/kit-startup.test.ts`

- [x] **T3** Assert the server writes only protocol messages to stdout → AC-2
  - files: `test/server.test.ts`
  - The test spawns the server and gives the client a line-splitting transport over the child's streams, as the plan's "Stdout purity" says. This guards against regressions; today's code passes it.
  - check: `npm run test:file -- test/server.test.ts`

- [x] **T4** Prove the installed package ignores a decoy kit → AC-1
  - files: `scripts/check-package.mjs`
  - Adds the decoy step from the plan's "Packaged run". `test/check-package.test.ts` is unchanged and keeps proving the version-mismatch failure.
  - check: `npm run check:package`

- [x] **T5** [P] Add the Inspector gate script → AC-7
  - files: `scripts/inspector-gate.mjs`
  - check: `npm run gate:inspector`

- [x] **T6** [P] Add the legacy elicitation fixtures and check script → AC-8
  - files: `fixtures/elicit-server.ts`, `fixtures/no-elicit-server.ts`, `scripts/check-legacy-elicitation.mjs`
  - check: `npm run check:elicitation`

- [x] **T7** Prove both scripts fail when they should, and run them in CI → AC-7, AC-8
  - files: `test/inspector.check.ts`, `.github/workflows/ci.yml`, `README.md`, `CHANGELOG.md`
  - `inspector.check.ts`: the gate against `node -e ""` exits non-zero; the elicitation check against `fixtures/no-elicit-server.ts` exits non-zero and names step 3.
  - CI: a new `inspector` job (ubuntu-latest, macos-latest, windows-latest; Node 26) runs `npm ci`, `npm run build`, `npm run gate:inspector`, `npm run check:elicitation`, `npm run test:inspector`. `ci-ok` needs it.
  - README "Develop": the new checks, and what the startup failure messages mean. CHANGELOG line under Unreleased.
  - check: `npm run test:inspector`

### A1 · Follow-up from verify round 1

- [x] **T8** Remove the startup tests' temp folders → (A1/G4)
  - files: `test/helpers/package-copy.ts`, `test/kit-startup.test.ts`, `test/package-copy.test.ts`
  - Test first: `test/package-copy.test.ts`, the two checks in A1's Design: the helper removes a copy, a `tempDir` folder and the copy's link while `node_modules/@modelcontextprotocol/server/package.json` in the repository survives; a child run of `test/kit-startup.test.ts` with `TMPDIR`/`TEMP`/`TMP` set to a fresh folder leaves it empty.
  - check: `npm run test:file -- test/package-copy.test.ts test/kit-startup.test.ts`

### A2 · Follow-up from verify round 2

- [x] **T9** Remove the kit unit tests' temp folders → (A2/G5)
  - files: `test/kit.test.ts`, `test/package-copy.test.ts`
  - Test first: the child-run helper in `test/package-copy.test.ts`, run for `test/kit.test.ts`, fails while that file leaks. Then `test/kit.test.ts` uses `tempDir` and `after(cleanup)`.
  - check: `npm run test:file -- test/package-copy.test.ts test/kit.test.ts`

## Evidence

| Acceptance criterion | Result | Evidence (test, command output, manual check) |
| --- | --- | --- |
| AC-1 | pass | `test/kit-startup.test.ts` "starts with the bundled kit, ignoring a decoy kit in the working folder and on PATH"; `npm run check:package` on the installed package: "installed server uses its own kit, not the decoy in the working folder or on PATH", in the `package` job on macOS, Linux, Windows (CI run 49041738457 (PR #9)) |
| AC-2 | pass | `test/server.test.ts`: every revision (2024-10-07 to 2025-11-25, and 2026-07-28) answers with name and version, every stdout line is JSON-RPC 2.0, exit 0 on stdin close; 3 OSes × Node 22/24/26 (CI run 49041738457 (PR #9)) |
| AC-3 | pass | `test/kit-startup.test.ts` "refuses a kit whose version differs from the pin" (initialize and server/discover): exit 1, empty stdout, stderr names both versions and "Reinstall jsdd-mcp"; all OSes (CI run 49041738457 (PR #9)) |
| AC-4 | pass | `test/kit-startup.test.ts` "refuses a bundle missing" skills, bin/jsdd, templates, starters: exit 1, empty stdout, stderr names the item; unit `test/kit.test.ts` `missingBundleItems`; all OSes (CI run 49041738457 (PR #9)) |
| AC-5 | pass | `test/kit-startup.test.ts` "refuses to start when no bash can be found" (PATH = empty folder), incl. windows-latest; unit `test/kit.test.ts` `findBash` skips System32/WindowsApps and finds Git Bash next to git.exe (CI run 49041738457 (PR #9)) |
| AC-6 | pass | `test/kit-startup.test.ts` "bin/jsdd fails" (stderr has "exit 3" and "err line 10") and "gives no version" (stderr has "gave no version" and "not json"); unit `evaluateKit` keeps the last 20 lines and passes the kit's jq message through (CI run 49041738457 (PR #9)) |
| AC-7 | pass | `npm run gate:inspector`: "inspector gate passed on the legacy era" / "on the modern era" in the `inspector` job on macOS, Linux, Windows; `test/inspector.check.ts`: the gate fails against `node -e ""` (CI run 49041738457 (PR #9)) |
| AC-8 | pass | `npm run check:elicitation`: "legacy elicitation round trip passed on 2025-11-25" (connection shows protocolVersion 2025-11-25, elicitation origin server-request, result "hello jsdd") on macOS, Linux, Windows; `test/inspector.check.ts`: fails at step 3 against `fixtures/no-elicit-server.ts` (CI run 49041738457 (PR #9)) |
