# 008 · Tasks: Atomic claims and enforced ticking

Every task: write its tests first and see them fail. stdout carries only protocol messages, so anything else goes to stderr. Tests run on macOS, Linux and Windows with Git Bash, so a check used in a test is a Node.js script, not a shell one. A task that changes a type in `src/` also runs `npm run typecheck`, which covers the tests.

## Tasks

- [x] **T1** Keep the kit's data on a refusal, and never cut off a change → AC-2, AC-15, AC-17
  - files: `src/kit.ts`, `test/kit.test.ts`
  - refs: "What was tried", "Kit adapter (`src/kit.ts`)", "Tests", D2, D3, DEC-21
  - Adds `answer` on failures, the kinds `read` and `change`, and `detached`. The kind `check` comes in T5. The leftover command of a `change` test runs `cd /` first, so Windows can delete the temp folder.
  - check: `npm run test:file -- test/kit.test.ts test/status.test.ts test/coverage.test.ts test/tools.test.ts`

- [x] **T2** Take workarounds out of the kit's texts → AC-3, AC-10, AC-14
  - files: `src/texts.ts`, `src/kit.ts`, `test/texts.test.ts`, `test/kit.test.ts`
  - refs: "What was tried", "Texts (`src/texts.ts`)", "Tests", D4
  - Pure functions, plus the call to them in `askKit`. Use the six kit texts of "What was tried" as cases.
  - check: `npm run test:file -- test/texts.test.ts test/kit.test.ts`

- [x] **T3** Serve `claim_task` → AC-1, AC-2, AC-3, AC-4, AC-5
  - files: `src/tools.ts`, `test/claim.test.ts`, `test/helpers/project.ts`, `test/tools.test.ts`, `test/skills.test.ts`, `test/package-copy.test.ts`
  - refs: "Tools (`src/tools.ts`)", "Texts (`src/texts.ts`)", "Kit adapter (`src/kit.ts`)", "Tests", D2, D4, D5, DEC-10
  - Adds `workProject`. In `tools.test.ts`, pick the two read-only tools by name and compare counts with the first `tools/list` answer, so later tools don't break it.
  - check: `npm run test:file -- test/claim.test.ts test/tools.test.ts test/skills.test.ts test/package-copy.test.ts`

- [x] **T4** Serve `release_claim`, and prove claims are shared with `bin/jsdd` → AC-6, AC-14
  - files: `src/tools.ts`, `test/release.test.ts`, `test/skills.test.ts`, `test/package-copy.test.ts`
  - refs: "Tools (`src/tools.ts`)", "Texts (`src/texts.ts`)", "Kit adapter (`src/kit.ts`)", "Tests", D2, D4, D5
  - Remote mode: `git config jsdd.claims remote` in the temp project, with a bare temp repository as `origin`.
  - check: `npm run test:file -- test/release.test.ts test/tools.test.ts test/skills.test.ts test/package-copy.test.ts`

- [x] **T5** Run a check with a limit, and stop all of it → AC-11
  - files: `src/kit.ts`, `src/project.ts`, `test/kit.test.ts`, `test/project.test.ts`
  - refs: "Kit adapter (`src/kit.ts`)", "Check time limit (`src/project.ts`)", "Server entry (`src/server.ts`)", "What was tried", "Tests", "Risks and unknowns", D1, D3, DEC-21
  - Adds the kind `check`, `stopGroup`, and `checkLimit` with its unit cases in `test/project.test.ts`. `checkLimit` is optional in `KitContext`; `server.ts` sets it in T6. The test's fake kit starts two Node.js processes that write their pids; both must be gone after a timeout and after a cancel. Windows is proven only by CI.
  - check: `npm run test:file -- test/kit.test.ts test/project.test.ts`

- [x] **T6** Serve `tick_task` → AC-7, AC-8, AC-9, AC-10, AC-12
  - files: `src/tools.ts`, `src/server.ts`, `test/tick.test.ts`, `test/skills.test.ts`, `test/package-copy.test.ts`
  - refs: "Tools (`src/tools.ts`)", "Texts (`src/texts.ts`)", "Kit adapter (`src/kit.ts`)", "Server entry (`src/server.ts`)", "Check time limit (`src/project.ts`)", "What was tried", "Tests", D1, D4, D5, DEC-10
  - AC-12's bad values start the real server; its other cases are in `test/project.test.ts`.
  - check: `npm run test:file -- test/tick.test.ts test/tools.test.ts test/skills.test.ts test/package-copy.test.ts`

- [x] **T7** Prove stopping, answering meanwhile, and a killed server → AC-11, AC-13, AC-15
  - files: `test/stop.test.ts`, `test/package-copy.test.ts`, and `src/` where a case fails
  - refs: "Tests", "Tools (`src/tools.ts`)", "Kit adapter (`src/kit.ts`)", "Check time limit (`src/project.ts`)", "What was tried", "Risks and unknowns", D2, D3
  - After a kill during a claim, wait for the lock to go before asserting. After a kill during a check, wait for the check to end, then the box is ticked only if it passed.
  - check: `npm run test:file -- test/stop.test.ts test/package-copy.test.ts`

- [x] **T8** Prove bad arguments, failures and declarations of the three tools → AC-16, AC-17, AC-18
  - files: `test/tools.test.ts`, and `src/` where a case fails
  - refs: "Tools (`src/tools.ts`)", "Kit adapter (`src/kit.ts`)", "Check time limit (`src/project.ts`)", "Tests"
  - The silent kit runs in memory with a short `timeoutMs` and `checkLimit`, like the existing case.
  - check: `npm run test:file -- test/tools.test.ts`

- [x] **T9** Drive the three tools through MCP Inspector → AC-19
  - files: `scripts/mcpdo.mjs`, `scripts/check-work-tools.mjs`, `scripts/check-legacy-elicitation.mjs`, `package.json`, `test/inspector.check.ts`
  - refs: "Inspector check (R18)", "Tools (`src/tools.ts`)", "What was tried", D5, D6
  - The check runs the gate with the new script. Run `npm run test:inspector` (the failure paths) and `npm run check:elicitation` too, and record both in Evidence.
  - check: `npm run gate:inspector`

- [x] **T10** Document the three tools and the time limit → AC-10, AC-12
  - files: `README.md`, `scripts/check-docs.mjs`, `CHANGELOG.md`
  - refs: "Docs", "Tools (`src/tools.ts`)", "Check time limit (`src/project.ts`)", D1, DEC-10
  - First make `check-docs.mjs` fail on today's README, then write the text.
  - check: `npm run check:docs`

### A1 · Follow-up from verify round 1

- [x] **T11** Kill the server during a claim, not before it → AC-15 (A1/G1)
  - files: `test/stop.test.ts`
  - refs: "A1 · Verify round 1", "Tests", D2, D3, DEC-21
  - Test only. After `connect`, wait for `listTools`, then time one claim. For a server that died before it answered, wait for its claim to appear (up to 5 s) before asking for the locks: the kit may not have started yet. A whole claim has the kind of owner a server has, a UUID. See the new assertion fail with the old timing first.
  - check: `npm run test:file -- test/stop.test.ts`

- [ ] **T12** Say what a stopped check can have left → AC-11 (A1/G2)
  - files: `src/kit.ts`, `test/kit.test.ts`, `test/tick.test.ts`, `test/tools.test.ts`, `test/stop.test.ts`
  - refs: "A1 · Verify round 1", "Tools (`src/tools.ts`)", "What was tried", A1-1, A1-3
  - The three test files match today's timeout message, so they change with it. For the repair, claim a task, tick its box on disk by hand, and call `tick_task`: the answer has `already_ticked`, and the claim is done.
  - check: `npm run test:file -- test/kit.test.ts test/tick.test.ts test/tools.test.ts test/stop.test.ts`

- [ ] **T13** Stop a check on Windows that was cancelled before it reported its pid → AC-11 (A1/G3)
  - files: `src/kit.ts`, `test/kit.test.ts`
  - refs: "A1 · Verify round 1", "Kit adapter (`src/kit.ts`)", "Risks and unknowns", A1-2, D3, DEC-21
  - Start with the unit cases of `groupPid`, which fail before the change on every OS. The marker test cancels right after the call: its fake kit starts a Node.js program that writes a file after 3 s, and 6 s after the answer the file must not exist. Windows is proven only by CI.
  - check: `npm run test:file -- test/kit.test.ts`

- [ ] **T14** Test that a bad argument is named → AC-16 (A1/G4)
  - files: `test/tools.test.ts`
  - refs: "A1 · Verify round 1"
  - Test only: match `data/spec` or `data/task`, since the tools' own names contain "task".
  - check: `npm run test:file -- test/tools.test.ts`

## Evidence

| Acceptance criterion | Result | Evidence (test, command output, manual check) |
| --- | --- | --- |
| AC-1 | pass | `test/claim.test.ts` "claims a named task…" (legacy, modern): owner compared with `jsdd claims` |
| AC-2 | pass | `test/claim.test.ts` "refuses a task that waits…" (legacy, modern): four refusals with the kit's reason, no claim made |
| AC-3 | pass | `test/claim.test.ts` "without a task, claims the next one…" (legacy, modern) |
| AC-4 | pass | `test/claim.test.ts` "of three sessions that claim a task at once…": 20 rounds, two servers and `bin/jsdd` |
| AC-5 | pass | `test/claim.test.ts` "claims a named task…": second claim answers `already_yours` |
| AC-6 | pass | `test/release.test.ts` "claims and releases are shared…": local and remote mode, both ways, both eras |
| AC-7 | pass | `test/tick.test.ts` "a passing check ticks…" (legacy, modern) |
| AC-8 | pass | `test/tick.test.ts` "refuses a task that is unclaimed…" (legacy, modern): no marker file, so no check ran |
| AC-9 | pass | `test/tick.test.ts` "a failing check returns…" (legacy, modern): exit 3, both outputs, 1000 lines cut |
| AC-10 | pass | `test/tick.test.ts` "a manual check, or none…" (legacy, modern) |
| AC-11 | pass on macOS | `test/stop.test.ts` limit and cancel (legacy, modern). Linux and Windows: pending CI. See G2, G3 |
| AC-12 | pass | `test/project.test.ts`; `test/tick.test.ts` "a bad time limit…" (legacy, modern) |
| AC-13 | pass | `test/stop.test.ts` "a cancelled call…, and status is answered…" (legacy, modern) |
| AC-14 | pass | `test/release.test.ts` "releases only a claim of its own session" (legacy, modern) |
| AC-15 | unproven | Idle and during a check: `test/stop.test.ts`, pass. During a claim: the test kills the server before the claim starts (G1) |
| AC-16 | pass | `test/tools.test.ts` "…refuse a spec or task the kit can't read…" (legacy, modern); weak assertion (G4) |
| AC-17 | pass | `test/tools.test.ts` "…report a missing project…" (legacy, modern) and the silent kit |
| AC-18 | pass | `test/tools.test.ts` "…declared as changing the project…" (legacy, modern) |
| AC-19 | pass on macOS | `npm run gate:inspector`: 5 work tool steps on each era; failure path in `npm run test:inspector` (5 pass). Linux and Windows: pending CI |
