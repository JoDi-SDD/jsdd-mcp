# 004 · Verify report: Repository layout, build, test command, and CI

**Round:** 2 · **Date:** 2026-12-12 · **Git range:** origin/main..0fcc943 (`[004]` commits)
**Outcome:** converged
**Decision:** none needed
**Planned as:** round 1 gaps planned as A1 in plan.md

## Acceptance criteria

| AC | Result | Evidence | Gap |
| --- | --- | --- | --- |
| AC-1 | pass | CI run 49037935701 on 0fcc943, all 14 jobs green; local fresh clone builds and tests | |
| AC-2 | pass | `fetch-kit.test.ts`; `npm run check:kit`; CI clean-tree step | |
| AC-3 | pass | `fetch-kit.test.ts` mismatch and 404 cases | |
| AC-4 | pass | `server.test.ts`: 5 legacy revisions and 2026-07-28, exit 0 on stdin close; still green after T11 | |
| AC-5 | pass | 14 CI jobs green; ruleset 29382608 requires `ci-ok` on `main` | |
| AC-6 | pass | `package` job green on all 3 OSes; `check-package.test.ts` | |
| AC-7 | pass | `skills` job green; `npm run verify:skills` | |
| AC-8 | pass | `npm run check:node-lines`: 22, 24, 26 | |
| AC-9 | pass | `check-kit-version-source.test.ts`: 12 pass. The round 1 scanner passed the same forms, so the test proves the fix | |
| AC-10 | pass | `npm run check:docs`; full suite | |

Full suite: `jsdd suite 004` passed on 0fcc943 (24 tests), recorded in `suite-result.txt`.

## Requirements

| R | Verdict | Where | Gap |
| --- | --- | --- | --- |
| R1 | delivered | package.json `build`, `test`; README "Develop"; ci.yml | |
| R2 | delivered | scripts/fetch-kit.mjs; package.json `files`; .gitignore | |
| R3 | delivered | scripts/fetch-kit.mjs `fail()` | |
| R4 | delivered | src/server.ts `serveStdio` | |
| R5 | delivered | ci.yml matrix and `ci-ok`; ruleset 29382608 | |
| R6 | delivered | scripts/check-package.mjs; `package` job | |
| R7 | delivered | fixtures/skills-server.ts; scripts/verify-skills.mjs; `skills` job | |
| R8 | delivered | package.json `engines`; ci.yml; scripts/check-node-lines.mjs | |
| R9 | delivered | kit-pin.json; DEC-14; scripts/check-kit-version-source.mjs (`names` rule, `--root`) | |
| R10 | delivered | specs/constitution.md "Project specifics" | |

## Unrequested behavior

None beyond what Deviations T1 (A1/G4) records.

## Plan drift

None unrecorded. Round 1 drift is recorded as Deviations A1/G2 and A1/G3.

## Tickets

## Proposed actions

None. Round 1 gaps G1–G4 are closed as chosen (A1: T10, T11, and the Deviations).

## History

| Round | Date | Outcome | Decision |
| --- | --- | --- | --- |
| 1 | 2026-12-12 | gaps found | approved (JoDi27) |
| 2 | 2026-12-12 | converged | none needed |
