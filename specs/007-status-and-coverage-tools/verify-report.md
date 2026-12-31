# 007 · Verify report: Status and coverage tools

**Round:** 1 · **Date:** 2026-12-31 · **Git range:** 4554d59..77dfc03
**Outcome:** gaps found
**Decision:** approved (JoDi27, 2026-12-31)
**Planned as:** A1 in plan.md

## Acceptance criteria

| AC | Result | Evidence | Gap |
| --- | --- | --- | --- |
| AC-1 | pass | `test/status.test.ts`, both eras | none |
| AC-2 | pass | `test/status.test.ts`, both eras | none |
| AC-3 | pass | `test/status.test.ts`, both eras | none |
| AC-4 | pass | `test/status.test.ts`, both eras | none |
| AC-5 | pass | `test/coverage.test.ts`, both eras | none |
| AC-6 | pass | `test/coverage.test.ts`, both eras | none |
| AC-7 | pass | `test/coverage.test.ts`, both eras, with a marker file | none |
| AC-8 | fail | Reproduced through the built server: `SDD_REQUIREMENTS` naming project B's file makes a server started in A return B's requirements; `GIT_CEILING_DIRECTORIES` at the repository root makes a start in a subfolder report on the subfolder's own `specs/`. The test's decoys cover only `SDD_ROOT`, `GIT_DIR` and `GIT_WORK_TREE` | G1 |
| AC-9 | pass | `test/tools.test.ts`, both eras | none |
| AC-10 | pass | `test/tools.test.ts` and `test/kit.test.ts` | none |
| AC-11 | pass | `test/tools.test.ts`, file hashes and claims, both eras | none |
| AC-12 | pass | `test/tools.test.ts`, both eras | none |
| AC-13 | pass | `npm run gate:inspector` and `npm run test:inspector` 4/4 on macOS; Linux and Windows run in the pull request | none |

Full suite: `jsdd suite 007` passed (111 tests, 0 skipped) on 77dfc03, on macOS with Node 26.

## Requirements

| R | Verdict | Where | Gap |
| --- | --- | --- | --- |
| R1 | delivered | `src/tools.ts:114-117`, `src/kit.ts:209` | none |
| R2 | delivered | `src/server.ts:31`, `src/kit.ts:120-128` | none |
| R3 | delivered | `src/tools.ts:73-98` | none |
| R4 | delivered | `src/tools.ts:134-137` | none |
| R5 | delivered | `src/tools.ts:52-59` | none |
| R6 | delivered | `src/tools.ts:31-50` | none |
| R7 | partial | `src/project.ts:8-11`; the list of removed variables in `src/kit.ts:118` is incomplete | G1 |
| R8 | delivered | `src/kit.ts:209-217` | none |
| R9 | delivered | `src/kit.ts:131-206` | none |
| R10 | delivered | `src/tools.ts:7,115,135` | none |
| R11 | delivered | `src/tools.ts:61-63` | none |
| R12 | delivered | `scripts/inspector-gate.mjs:25-49`, `.github/workflows/ci.yml` `inspector` job | none |

## Unrequested behavior

None.

## Plan drift

None unrecorded.

## Tickets

## Proposed actions

- **G1** The server's environment can still make the tools report on another project. Options: (a) fix the code (recommended): also remove `SDD_REQUIREMENTS` and `GIT_CEILING_DIRECTORIES` before running the kit, with both as decoys in the AC-8 test · `src/kit.ts`, `test/kit.test.ts`, `test/tools.test.ts` · check: `npm run test:file -- test/tools.test.ts test/kit.test.ts` → AC-8 (R7); (b) change the spec: narrow R7 and AC-8 to the four variables removed today. Chosen: a (JoDi27)

Notes that are not gaps:

- `SDD_DOCS_DIR` stays: it only names a folder inside the same project. An absolute value stops the server at startup, with the kit's message saying it must be relative.
- Possible Windows flake, from reading and not run: if the bash found there is Git's launcher, a timeout may leave the real bash holding the fake script for up to 5 s, and the "leaves nothing in the temp folder" tests would fail.

## History

| Round | Date | Outcome | Decision |
| --- | --- | --- | --- |
| 1 | 2026-12-31 | gaps found (G1) | approved (JoDi27, 2026-12-31), planned as A1 |
