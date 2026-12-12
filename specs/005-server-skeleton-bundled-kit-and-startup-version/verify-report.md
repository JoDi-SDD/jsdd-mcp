# 005 · Verify report: Server skeleton, bundled kit, and startup version check

**Round:** 1 · **Date:** 2026-12-12 · **Git range:** origin/main..HEAD (a250f88..1e91a15, the `[005]` commits)
**Outcome:** gaps found
**Decision:** approved (JoDi27, 2026-12-12)
**Planned as:** A1 in plan.md

## Acceptance criteria

| AC | Result | Evidence | Gap |
| --- | --- | --- | --- |
| AC-1 | pass | `test/kit-startup.test.ts` decoy kit in cwd and first on PATH; `npm run check:package` decoy step on the installed package, in the `package` job on macOS, Linux, Windows (CI run 49041738457) | none |
| AC-2 | pass | `test/server.test.ts`: every supported revision plus 2026-07-28; every stdout line is JSON-RPC 2.0; exit 0 | none |
| AC-3 | pass | `test/kit-startup.test.ts` version mismatch, with `initialize` and `server/discover` | none |
| AC-4 | pass | `test/kit-startup.test.ts` each of the four items missing; `test/kit.test.ts` `missingBundleItems` | none |
| AC-5 | pass | `test/kit-startup.test.ts` empty PATH, on all three OSes; `test/kit.test.ts` Windows lookup | none |
| AC-6 | pass | `test/kit-startup.test.ts` "bin/jsdd fails" and "gives no version", both quoting the script's output | none |
| AC-7 | pass | `npm run gate:inspector` on both eras in the `inspector` job on all three OSes; `test/inspector.check.ts` failure path | none |
| AC-8 | pass | `npm run check:elicitation` on 2025-11-25, on all three OSes; fails at step 3 against `fixtures/no-elicit-server.ts` | none |

Full suite: `jsdd suite 005` passed (55 tests) on 1e91a15; see `suite-result.txt`. CI run 49041738457 passed all 17 jobs.

## Requirements

| R | Verdict | Where | Gap |
| --- | --- | --- | --- |
| R1 | delivered | `src/kit.ts` `packageRoot`/`kitRoot` from `import.meta.url` only; `package.json` `files` has `kit-pin.json` | none |
| R2 | delivered | `src/server.ts` calls `checkKit()` before `serveStdio`; `src/kit.ts` `runJsdd(..., ['version', '--json'])` | none |
| R3 | delivered | `src/kit.ts` `evaluateKit` version step; `src/server.ts` exit code 1 | none |
| R4 | delivered | `src/kit.ts` `missingBundleItems`, `evaluateKit` first step | none |
| R5 | delivered | `src/kit.ts` `findBash`, `evaluateKit` bash step | none |
| R6 | delivered | `src/kit.ts` `evaluateKit` run step, last 20 lines of stderr (stdout when stderr is empty) | none |
| R7 | delivered | `src/server.ts` serves unchanged after a pass; `src/kit.ts` captures the child's stdout | none |
| R8 | delivered | `scripts/inspector-gate.mjs`; CI `inspector` job, needed by `ci-ok` | none |
| R9 | delivered | `fixtures/elicit-server.ts`, `scripts/check-legacy-elicitation.mjs`; CI `inspector` job | none |

## Unrequested behavior

- `src/kit.ts` `pinnedVersion`: if `kit-pin.json` is missing or unreadable, the read throws uncaught, and the server exits 1 with a Node stack trace instead of a `jsdd-mcp:` message. No R covers this file; it always ships in the package. (G2)
- When bash can't be spawned at all, the message reads `exit null` before the spawn error text. That is within R6, but worded awkwardly. (Not a gap.)
- The startup tests leave their package copies and decoy folders in the temp directory, about 12 copies per `npm test` run. (G4)

## Plan drift

- Plan "CI" and T7 list an `npm run build` step in the `inspector` job. The job has none, because each of its npm scripts builds first. No Deviation records this. (G1)
- Plan "Kit adapter" names `runJsdd(args)`, but the code has `runJsdd(bash, kit, args)`. `src/kit.ts` is still the only module that runs `bin/jsdd`. (G3)

## Tickets

## Proposed actions

- **G1** The `inspector` job has no separate build step. Options: (a) record a Deviation in plan.md: each script's npm entry builds first, so the step was dropped (recommended); (b) fix the code: add `- run: npm run build` to the job · `.github/workflows/ci.yml` · check: CI `inspector` job → AC-7, AC-8. Chosen: a (JoDi27)
- **G2** A missing or unreadable `kit-pin.json` crashes with a stack trace. Options: (a) move to BACKLOG.md "Next": a clear startup message when `kit-pin.json` is missing or unreadable (recommended: no R asks for it, and the file always ships); (b) change the spec: widen R4 and AC-4 to cover `kit-pin.json`, then fix the code in `src/kit.ts` with a startup test that deletes it from the copy. Chosen: a (JoDi27)
- **G3** Record a Deviation in plan.md: `runJsdd` takes `bash` and `kit` as arguments, so the runner can pass what it already found. Approved (JoDi27)
- **G4** The startup tests leave temp folders behind. Options: (a) fix the code: remove each copy and decoy folder after its test · `test/helpers/package-copy.ts`, `test/kit-startup.test.ts` · check: `npm run test:file -- test/kit-startup.test.ts`; (b) move to BACKLOG.md "Next". Chosen: a (JoDi27)

## History

| Round | Date | Outcome | Decision |
| --- | --- | --- | --- |
| 1 | 2026-12-12 | gaps found | approved (JoDi27, 2026-12-12) |
