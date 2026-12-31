# 007 · Verify report: Status and coverage tools

**Round:** 2 · **Date:** 2026-12-31 · **Git range:** 4554d59..90d9496 (amendment A1: 90d9496)
**Outcome:** converged
**Decision:** none needed
**Planned as:** none needed (round 1's gap: A1 in plan.md)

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
| AC-8 | pass | `test/tools.test.ts` and `test/kit.test.ts`, both eras, with all six variables; the round-1 reproduction now gives the right project | none |
| AC-9 | pass | `test/tools.test.ts`, both eras | none |
| AC-10 | pass | `test/tools.test.ts` and `test/kit.test.ts` | none |
| AC-11 | pass | `test/tools.test.ts`, file hashes and claims, both eras | none |
| AC-12 | pass | `test/tools.test.ts`, both eras | none |
| AC-13 | pass | `npm run gate:inspector` and `npm run test:inspector` 4/4 on macOS; Linux and Windows run in the pull request | none |

Full suite: `jsdd suite 007` passed (111 tests, 0 skipped), on macOS with Node 26. `gate:inspector`, `test:inspector`, `check:package`, `check:docs` and `typecheck` pass there too.

## Requirements

| R | Verdict | Where | Gap |
| --- | --- | --- | --- |
| R1 | delivered | `src/tools.ts:114-117`, `src/kit.ts:209` | none |
| R2 | delivered | `src/server.ts:31`, `src/kit.ts:120-128` | none |
| R3 | delivered | `src/tools.ts:73-98` | none |
| R4 | delivered | `src/tools.ts:134-137` | none |
| R5 | delivered | `src/tools.ts:52-59` | none |
| R6 | delivered | `src/tools.ts:31-50` | none |
| R7 | delivered | `src/project.ts:8-11`, `src/kit.ts:116` (six names) | none |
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

None. Round 1's G1 (option a, chosen by JoDi27) is closed by T7.

Notes that are not gaps:

- `SDD_DOCS_DIR` stays: it only names a folder inside the same project. An absolute value stops the server at startup, with the kit's message saying it must be relative.
- The startup check of spec 005 runs the kit in the start folder with the full environment, so a broken `docs_dir` there stops the server, with a message, also when `JSDD_MCP_PROJECT` names a good project. No wrong project is reported on and no R of this spec covers it: BACKLOG.md "Next".
- Possible Windows flake, from reading and not run: if the bash found there is Git's launcher, a timeout may leave the real bash holding the fake script for up to 5 s, and the "leaves nothing in the temp folder" tests would fail.

## History

| Round | Date | Outcome | Decision |
| --- | --- | --- | --- |
| 1 | 2026-12-31 | gaps found (G1) | approved (JoDi27, 2026-12-31), planned as A1 |
| 2 | 2026-12-31 | converged | none needed |
