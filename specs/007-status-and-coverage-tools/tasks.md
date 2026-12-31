# 007 · Tasks: Status and coverage tools

Every task: write its tests first and see them fail. stdout carries only protocol messages, so anything else goes to stderr.

## Tasks

- [x] **T1** Ask the bundled kit for a JSON answer without blocking the server → AC-10
  - files: `src/kit.ts`, `test/kit.test.ts`
  - refs: "Kit adapter (`src/kit.ts`)", "What was tried", "Tests", D2, D5, D6
  - Adds `runJsddAsync`, `readAnswer` and `askKit`, and `bash` in `checkKit`'s success result. The timeout test's fake kit runs `cd /`, then `sleep 5` without `exec`. `test/package-copy.test.ts` proves `kit.test.ts` still leaves its temp folder empty.
  - check: `npm run test:file -- test/kit.test.ts test/package-copy.test.ts`

- [x] **T2** Serve `get_status` for the project folder → AC-1, AC-2, AC-3, AC-4
  - files: `src/project.ts`, `src/tools.ts`, `src/server.ts`, `test/helpers/project.ts`, `test/status.test.ts`, `test/skills.test.ts`
  - refs: "What was tried", "Kit adapter (`src/kit.ts`)", "Project folder (`src/project.ts`)", "Tools (`src/tools.ts`)", "Server entry (`src/server.ts`)", "Tests", D1, D2, D3, D4, DEC-10
  - `test/skills.test.ts` now expects the tool list to be exactly `get_status`; T3 adds `get_coverage` to it.
  - check: `npm run test:file -- test/status.test.ts test/skills.test.ts`

- [x] **T3** Serve `get_coverage` with the kit's four filters → AC-5, AC-6, AC-7
  - files: `src/tools.ts`, `test/coverage.test.ts`, `test/skills.test.ts`
  - refs: "What was tried", "Tools (`src/tools.ts`)", "Tests", D2, D4
  - check: `npm run test:file -- test/coverage.test.ts test/skills.test.ts`

- [x] **T4** Prove both tools handle projects, failures and read-only use → AC-8, AC-9, AC-10, AC-11, AC-12
  - files: `test/tools.test.ts`, `test/package-copy.test.ts`, and `src/` where a case fails
  - refs: "Kit adapter (`src/kit.ts`)", "Project folder (`src/project.ts`)", "Tools (`src/tools.ts`)", "Tests", D2, D6
  - Add `tools.test.ts` to the child-run list in `test/package-copy.test.ts`, which proves it leaves its temp folder empty.
  - check: `npm run test:file -- test/tools.test.ts test/package-copy.test.ts`

- [x] **T5** Call both tools in the Inspector gate → AC-13
  - files: `scripts/inspector-gate.mjs`, `fixtures/no-project-server.ts`, `test/inspector.check.ts`
  - refs: "Inspector gate (R12)", "What was tried"
  - The check runs the failure paths, whose new case also passes the earlier steps. Run `npm run gate:inspector` too and record its result in Evidence.
  - check: `npm run test:inspector`

- [x] **T6** Document the tools and the project folder → AC-8
  - files: `README.md`, `scripts/check-docs.mjs`, `CHANGELOG.md`
  - refs: "Docs", "Tools (`src/tools.ts`)", "Project folder (`src/project.ts`)", D1, D6
  - First make `check-docs.mjs` fail on today's README, then write the section.
  - check: `npm run check:docs`

### A1 · Follow-up from verify round 1

- [x] **T7** Ignore the two other variables that point the kit at another project → AC-8 (A1/G1)
  - files: `src/kit.ts`, `test/kit.test.ts`, `test/tools.test.ts`, `test/helpers/project.ts`, `README.md`, `scripts/check-docs.mjs`
  - refs: "Kit adapter (`src/kit.ts`)", "A1 · Verify round 1", D6, A1-1, A1-2
  - Tests first: both variables as decoys in the two existing tests, and a start in the subfolder with `GIT_CEILING_DIRECTORIES` at the repository's root. README, "Project folder": such variables are ignored, and `docs_dir` in `specs/jsdd.yml` names another docs folder. `check-docs.mjs` requires the README to name `SDD_REQUIREMENTS`, so run `npm run check:docs` too.
  - check: `npm run test:file -- test/tools.test.ts test/kit.test.ts`

## Evidence

| Acceptance criterion | Result | Evidence (test, command output, manual check) |
| --- | --- | --- |
| AC-1 | pass | `test/status.test.ts` "returns the kit's board…" (legacy, modern): equals the bundled kit's answer for 7 specs, one invalid and one claimed, less three known texts |
| AC-2 | pass | Same test: 003 set to `done` on disk between two calls; the second result shows it |
| AC-3 | pass | `test/status.test.ts` "a claim of the session the server was started from…" (legacy, modern): owner and text name the claimer, not "you" |
| AC-4 | pass | `test/status.test.ts`, same test as AC-1: 003 and 006 have skill `plan` and no text; 004 keeps "claimed by"; 005 keeps its reason |
| AC-5 | pass | `test/coverage.test.ts` "returns the kit's coverage for every filter" (legacy, modern), case without filters |
| AC-6 | pass | Same test: each filter alone, all four together, and an unknown ID with the warning `no requirements in scope` |
| AC-7 | pass | `test/coverage.test.ts` "refuses a filter value…" (legacy, modern): 7 bad values name the filter; the marker file shows the kit did not run |
| AC-8 | pass | `test/tools.test.ts` "both tools report on the start folder's project…" (legacy, modern): space in the path, a subfolder with its own `specs/`, and five decoy variables plus `GIT_CEILING_DIRECTORIES`; `test/kit.test.ts`: none of the six reaches the kit. Failed in round 1 (G1), fixed by T7; each new variable alone fails the test when it is not removed |
| AC-9 | pass | `test/tools.test.ts` "without a kit project…" (legacy, modern): no `specs/`, and a missing folder |
| AC-10 | pass | `test/tools.test.ts` failing, refusing and unreadable kits (legacy, modern), and one that never answers (in memory, 500 ms); `test/kit.test.ts` `readAnswer`, `runJsddAsync`, `askKit` |
| AC-11 | pass | `test/tools.test.ts` "both tools change nothing…" (legacy, modern): sha256 of every file, `.git` included, and the claims, before and after. Adding `--write` fails it |
| AC-12 | pass | Same test: the text of both tools parses to their structured answer |
| AC-13 | pass (local, macOS) | T5: `npm run gate:inspector` passed `tools/call get_status` and `tools/call get_coverage` on both eras; `npm run test:inspector` 4/4, with the gate failing on `tools/call get_status` outside a project. Linux and Windows run in CI. |
