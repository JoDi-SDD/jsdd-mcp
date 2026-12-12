# 004 · Tasks: Repository layout, build, test command, and CI

## Tasks

- [x] **T1** Scaffold the package, toolchain, and every npm script → AC-1
  - files: `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.test.json`, `.gitignore`, `src/server.ts` (stub that only exports its name)
  - check: `npm run typecheck`
  - notes: exact pins from the plan's Versions table. Add every script from the plan's Scripts table now, with `node -e "process.exit(1)"` placeholders where the target doesn't exist yet, so later tasks don't touch `package.json` (except T4's `files` and `prepack`). `.gitignore` adds `kit/`, `kit.tmp/`, `dist/`, `node_modules/`, `*.tgz`.

- [x] **T2** Fetch and verify the pinned kit, test first → AC-2, AC-3
  - files: `scripts/fetch-kit.mjs`, `test/fetch-kit.test.ts`
  - check: `node --test test/fetch-kit.test.ts`
  - notes: tests serve a tarball they build from a local `node:http` server; fake version `0.0.0-test`. Cases: unpacks; checksum mismatch over an existing `<out>` leaves none; 404 leaves none and names URL and status; matching `.pin-sha256` makes no request.

- [x] **T3** Empty server answering every supported protocol revision → AC-4
  - files: `src/server.ts`, `test/server.test.ts`
  - check: `npm run test:file -- test/server.test.ts`
  - notes: also run `npm test` once on Node 22 and confirm the reporter counts more than zero tests.

- [x] **T4** Pack, install, and run the bundled `bin/jsdd` → AC-6
  - files: `scripts/check-package.mjs`, `test/check-package.test.ts`, `package.json` (`files`, `prepack` only)
  - check: `node scripts/check-package.mjs`
  - notes: its test runs it with `--pin` naming a different version and expects exit 1.

- [x] **T5** [P] Skill verifier on the bundled skills → AC-7
  - files: `fixtures/skills-server.ts`, `scripts/verify-skills.mjs`
  - check: `npm run verify:skills`

- [x] **T6** [P] Kit contents and single-source version checks → AC-2, AC-9
  - files: `scripts/check-kit-contents.mjs`, `scripts/check-kit-version-source.mjs`
  - check: `node scripts/check-kit-contents.mjs`

- [x] **T7** CI workflow on macOS, Linux, and Windows with Git Bash → AC-1, AC-5, AC-8
  - files: `.github/workflows/ci.yml`, `scripts/check-node-lines.mjs`
  - check: `node scripts/check-node-lines.mjs`
  - notes: jobs `test`, `package`, `skills`, and the aggregate `ci-ok`, as in the plan.

- [x] **T8** Make `ci-ok` required on `main` → AC-5
  - files: none (repository branch rules)
  - check: manual: on a pull request, every `test` and `package` job passes on macOS, Linux, and Windows, `ci-ok` passes, and the branch rules for `main` list `ci-ok` as a required status check (the owner sets this; record the run link and `gh api repos/JoDi-SDD/jsdd-mcp/rules/branches/main` output)
  - checked: JoDi27 (via Claude, 2026-12-12): CI run https://github.com/JoDi-SDD/jsdd-mcp/actions/runs/49029304918 on 574598f passed all 14 jobs (test x9, package x3 on macOS/Linux/Windows Git Bash, skills, ci-ok); ruleset 29382608 'main: require ci-ok' is active and rules/branches/main lists ci-ok as the only required status check. (2026-12-12)

- [x] **T9** Developer docs and the test command → AC-1, AC-10
  - files: `README.md` ("Develop": requirements Node 22.18+, bash, jq, Git Bash on Windows; build and test commands), `specs/constitution.md` (Test command: `npm test`), `CHANGELOG.md`, `scripts/check-docs.mjs`
  - check: `node scripts/check-docs.mjs`

### A1 · Follow-up from verify round 1

- [x] **T10** Harden the kit-version scanner and test it → AC-9 (A1/G1)
  - files: `scripts/check-kit-version-source.mjs`, `test/check-kit-version-source.test.ts`
  - check: `npm run test:file -- test/check-kit-version-source.test.ts`

- [x] **T11** Remove the unused `serverName` export → AC-4 (A1/G4)
  - files: `src/server.ts`
  - check: `npm run test:file -- test/server.test.ts`
  - notes: regression guard only; nothing used the export.

## Evidence

| Acceptance criterion | Result | Evidence (test, command output, manual check) |
| --- | --- | --- |
| AC-1 | pass | CI run 49029304918 (574598f) and 49029703890 (df36e64), all 14 jobs green: every `test` leg on macOS and Linux runs from a fresh checkout `npm ci`, `npm test`. Local fresh clone 2026-12-12: `npm ci`, `npm run build`, `npm test` → 12 pass. |
| AC-2 | pass | `test/fetch-kit.test.ts` "unpacks the bundle named by the pin"; `npm run check:kit` → "kit/ holds the bundle of kit 0.12.2" (includes `git check-ignore kit`); CI step "Build leaves the working tree clean" green; fresh clone `git status --porcelain` empty. |
| AC-3 | pass | `test/fetch-kit.test.ts` "refuses a checksum mismatch and leaves no bundle, even an old one" and "fails on an HTTP error…" pass. |
| AC-4 | pass | `test/server.test.ts`: 2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05, 2024-10-07 (legacy) and 2026-07-28 (modern) answer with name and version; "exits with code 0 when stdin closes" (Deviation T3). |
| AC-5 | pass | CI run 49029304918 (574598f) and 49029703890 (df36e64), all 14 jobs green: test ×9, package ×3 on macOS, Linux, Windows (Git Bash), skills, ci-ok. Ruleset 29382608 "main: require ci-ok" active on the default branch; `gh api repos/JoDi-SDD/jsdd-mcp/rules/branches/main` lists `ci-ok` as the required status check. |
| AC-6 | pass | `npm run check:package` → "installed package runs bundled bin/jsdd: kit 0.12.2"; `test/check-package.test.ts` proves exit 1 on a mismatching pin; `package` job green on all three OSes. |
| AC-7 | pass | `npm run verify:skills` → "Verified 9 skills and 13 files: no conformance errors.", exit 0, with `--require-digests`; `skills` job green. |
| AC-8 | pass | `npm run check:node-lines` → "engines and CI match the maintained LTS lines on 2026-12-12: 22, 24, 26". |
| AC-9 | pass (weak proof, G1) | DEC-14 in docs/decisions.md, ND-04 gone from Still open, BACKLOG ND-04 ticked with link; `check-kit-version-source.mjs` passes and a grep for `0.12` in package.json, src, scripts, test, fixtures, .github finds nothing. The scanner misses `JSDD_VERSION=v0.12.2`-style lines (verify-report G1). |
| AC-10 | pass | constitution Test command is `npm test`; `npm run check:docs` passes; `jsdd suite 004` → 12 pass. |
