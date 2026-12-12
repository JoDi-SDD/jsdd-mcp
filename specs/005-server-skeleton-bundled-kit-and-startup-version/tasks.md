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

- [ ] **T6** [P] Add the legacy elicitation fixtures and check script → AC-8
  - files: `fixtures/elicit-server.ts`, `fixtures/no-elicit-server.ts`, `scripts/check-legacy-elicitation.mjs`
  - check: `npm run check:elicitation`

- [ ] **T7** Prove both scripts fail when they should, and run them in CI → AC-7, AC-8
  - files: `test/inspector.check.ts`, `.github/workflows/ci.yml`, `README.md`, `CHANGELOG.md`
  - `inspector.check.ts`: the gate against `node -e ""` exits non-zero; the elicitation check against `fixtures/no-elicit-server.ts` exits non-zero and names step 3.
  - CI: a new `inspector` job (ubuntu-latest, macos-latest, windows-latest; Node 26) runs `npm ci`, `npm run build`, `npm run gate:inspector`, `npm run check:elicitation`, `npm run test:inspector`. `ci-ok` needs it.
  - README "Develop": the new checks, and what the startup failure messages mean. CHANGELOG line under Unreleased.
  - check: `npm run test:inspector`

## Evidence

| Acceptance criterion | Result | Evidence (test, command output, manual check) |
| --- | --- | --- |
| AC-1 | | |
| AC-2 | | |
| AC-3 | | |
| AC-4 | | |
| AC-5 | | |
| AC-6 | | |
| AC-7 | | |
| AC-8 | | |
