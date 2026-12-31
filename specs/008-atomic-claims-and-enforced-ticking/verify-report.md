# 008 · Verify report: Atomic claims and enforced ticking

**Round:** 1 · **Date:** 2026-12-31 · **Git range:** origin/main..be46735
**Outcome:** gaps found
**Decision:** approved (by JoDi27, 2026-12-31)
**Planned as:** A1 in plan.md

Full suite: passed (`jsdd suite 008`, 177 tests, macOS). Reviewed in a fresh context by sdd-reviewer. Nothing has run on Linux or Windows yet: the branch isn't pushed.

## Acceptance criteria

| AC | Result | Evidence | Gap |
| --- | --- | --- | --- |
| AC-1 | pass | `test/claim.test.ts` "claims a named task…" (legacy, modern): owner compared with `jsdd claims` |  |
| AC-2 | pass | `test/claim.test.ts` "refuses a task that waits…" (legacy, modern): four refusals with the kit's reason, no claim made |  |
| AC-3 | pass | `test/claim.test.ts` "without a task, claims the next one…" (legacy, modern) |  |
| AC-4 | pass | `test/claim.test.ts` "of three sessions that claim a task at once…": 20 rounds, two servers and `bin/jsdd` |  |
| AC-5 | pass | `test/claim.test.ts` "claims a named task…": second claim answers `already_yours` |  |
| AC-6 | pass | `test/release.test.ts` "claims and releases are shared…": local and remote mode, both ways, both eras |  |
| AC-7 | pass | `test/tick.test.ts` "a passing check ticks…" (legacy, modern) |  |
| AC-8 | pass | `test/tick.test.ts` "refuses a task that is unclaimed…" (legacy, modern): no marker file, so no check ran |  |
| AC-9 | pass | `test/tick.test.ts` "a failing check returns…" (legacy, modern): exit 3, both outputs, 1000 lines cut |  |
| AC-10 | pass | `test/tick.test.ts` "a manual check, or none…" (legacy, modern) |  |
| AC-11 | pass on macOS | `test/stop.test.ts` limit and cancel (legacy, modern). Linux and Windows: pending CI. See G2, G3 | G2, G3 |
| AC-12 | pass | `test/project.test.ts`; `test/tick.test.ts` "a bad time limit…" (legacy, modern) |  |
| AC-13 | pass | `test/stop.test.ts` "a cancelled call…, and status is answered…" (legacy, modern) |  |
| AC-14 | pass | `test/release.test.ts` "releases only a claim of its own session" (legacy, modern) |  |
| AC-15 | unproven | Idle and during a check: `test/stop.test.ts`, pass. During a claim: the test kills the server before the claim starts (G1) | G1 |
| AC-16 | pass | `test/tools.test.ts` "…refuse a spec or task the kit can't read…" (legacy, modern); weak assertion (G4) | G4 |
| AC-17 | pass | `test/tools.test.ts` "…report a missing project…" (legacy, modern) and the silent kit |  |
| AC-18 | pass | `test/tools.test.ts` "…declared as changing the project…" (legacy, modern) |  |
| AC-19 | pass on macOS | `npm run gate:inspector`: 5 work tool steps on each era; failure path in `npm run test:inspector` (5 pass). Linux and Windows: pending CI |  |

## Requirements

| R | Verdict | Where | Gap |
| --- | --- | --- | --- |
| R1 | delivered | `src/tools.ts` `claim_task` |  |
| R2 | delivered | `src/tools.ts` `claim_task`, `task ?? 'next'` |  |
| R3 | delivered | the kit decides; `src/tools.ts` `verdict` |  |
| R4 | delivered | `already_yours` passed on; tool description |  |
| R5 | delivered | `src/kit.ts` `runJsddAsync`: same kit, project and claim mode |  |
| R6 | delivered | `src/tools.ts` `tick_task` |  |
| R7 | delivered | `src/kit.ts` `readAnswer`; `src/tools.ts` `verdict` |  |
| R8 | delivered | `src/tools.ts` `tickVerdict`, `TASK_ARGS`; `src/texts.ts` |  |
| R9 | partial | `src/kit.ts` `stopGroup`, `runJsddAsync`, `readAnswer` | G2, G3 |
| R10 | delivered | `src/project.ts` `checkLimit`; `src/tools.ts` |  |
| R11 | delivered | `src/kit.ts`, asynchronous calls |  |
| R12 | delivered | `src/tools.ts` `release_claim` |  |
| R13 | delivered | `src/kit.ts`: detached, a `change` is never killed | G1 (its test) |
| R14 | delivered | `src/texts.ts`; `src/kit.ts` `readAnswer` |  |
| R15 | delivered | `src/tools.ts` input schemas |  |
| R16 | delivered | `src/kit.ts` `askKit`, `readAnswer` |  |
| R17 | delivered | `src/tools.ts` annotations, `success` |  |
| R18 | delivered | `scripts/check-work-tools.mjs`; `package.json` `gate:inspector`; CI |  |

## Unrequested behavior

None that needs action. The plan covers the own wording for a task that is ticked while its claim isn't marked done, and the longest limit a timer allows. `get_status` and `get_coverage` now run detached too, which changes nothing recorded in `docs/capabilities/stat.md`.

## Plan drift

- The plan says the server is killed 10 to 150 ms after the claim call. The test's delays start while the server is still starting, so no kill lands in a claim (G1). Not in Deviations.

## Tickets

## Proposed actions

- **G1** fix the code (test only): wait for one answered request before `claim_task`, spread the kills over the claim's length, and require that at least one server was killed before it answered and still left a whole claim. Measured on 2026-12-31: as the test does it, 0 of 10 rounds made a claim; after a first answer, 10 of 10 did, with no lock left, so the behavior looks right. · `test/stop.test.ts` · check: `npm run test:file -- test/stop.test.ts` → AC-15 (R13)
- **G2** a check that passes just before the limit is ticked but reported as stopped, with "the task stays claimed" (the reviewer saw it in 12 of 12 tries with `sleep 1` and a limit of 1.09 s). The state is right, and calling `tick_task` again repairs the claim. Options: (a) fix the code: word the message so that it is true in both cases, and say to call `tick_task` again to find out · `src/kit.ts`, `test/kit.test.ts`, `test/tick.test.ts` · check: `npm run test:file -- test/kit.test.ts test/tick.test.ts` (recommended); (b) record a Deviation; (c) move to BACKLOG.md, with a kit request for a limit inside `jsdd done`. → AC-11 (R9). Chosen: a (by JoDi27)
- **G3** on Windows, a call cancelled before the check has reported its pid stops the wrong process or none, so the check could run on and tick the task (found by reading; not run). Options: (a) fix the code: wait briefly for the pid before stopping, never stop with an empty one, and test a cancel right after the call · `src/kit.ts`, `test/kit.test.ts` · check: `npm run test:file -- test/kit.test.ts`, proven on Windows by CI (recommended); (b) record the risk, and move the fix to BACKLOG.md. → AC-11 (R9). Chosen: a (by JoDi27)
- **G4** fix the code (test only): match the argument's name as the message gives it (`data/task`), since the tool's own name contains "task" · `test/tools.test.ts` · check: `npm run test:file -- test/tools.test.ts` → AC-16 (R15)

AC-11 and AC-19 also need the pull request's CI on Linux and Windows. That is evidence still to come, not a gap in the code: the next round closes the spec only once `ci-ok` is green.

## History

| Round | Date | Outcome | Decision |
| --- | --- | --- | --- |
| 1 | 2026-12-31 | gaps found: G1 to G4 | approved (by JoDi27, 2026-12-31) |
