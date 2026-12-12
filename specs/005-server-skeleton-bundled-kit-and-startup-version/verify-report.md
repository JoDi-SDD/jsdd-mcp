# 005 · Verify report: Server skeleton, bundled kit, and startup version check

**Round:** 2 · **Date:** 2026-12-12 · **Git range:** origin/main..HEAD (amendment A1: c1f8824..5f68417)
**Outcome:** gaps found
**Decision:** approved (JoDi27, 2026-12-12)
**Planned as:** A2 in plan.md

## Acceptance criteria

| AC | Result | Evidence | Gap |
| --- | --- | --- | --- |
| AC-1 | pass | `test/kit-startup.test.ts` decoy test, assertions unchanged; `npm run check:package` (round 1, unchanged) | none |
| AC-2 | pass | `test/server.test.ts`, unchanged | none |
| AC-3 | pass | `test/kit-startup.test.ts` version mismatch, unchanged | none |
| AC-4 | pass | `test/kit-startup.test.ts` missing items, unchanged | none |
| AC-5 | pass | `test/kit-startup.test.ts` empty PATH, now with `tempDir` | none |
| AC-6 | pass | `test/kit-startup.test.ts` failing and versionless `bin/jsdd`, unchanged | none |
| AC-7 | pass | No change to `scripts/` or CI since round 1; round-1 CI evidence stands | none |
| AC-8 | pass | No change to the fixtures or the elicitation script since round 1 | none |

Full suite: `jsdd suite 005` passed (57 tests) on 5f68417. CI on 5f68417: 15 of 16 jobs passed, none failing, one still running when this round was recorded.

## Requirements

| R | Verdict | Where | Gap |
| --- | --- | --- | --- |
| R1–R9 | delivered | The amendment changed no file in `src/`, `scripts/`, `.github/` or `package.json`; round-1 verdicts stand | none |

Round-1 gaps: G1, G3 closed by Deviations rows A1/G1 and A1/G3; G2 closed by the BACKLOG.md "Next" item; G4 closed by T8 (`test/package-copy.test.ts` runs the startup tests with their own temp folder and asserts it ends empty; it fails without `after(cleanup)`).

## Unrequested behavior

- `test/kit.test.ts` (T1) makes `jsdd-kit-*` and `jsdd-pin-*` temp folders and never removes them. Same kind of leak as G4, in a file round 1 did not name. (G5)
- Older test files from earlier specs leak temp folders too (`test/check-kit-version-source.test.ts`, `test/fetch-kit.test.ts`, `test/check-package.test.ts`). Not this spec's work; not a gap here.

## Plan drift

None unrecorded. The T8 Deviation records the nested run's `NODE_TEST_CONTEXT` and reporter changes.

## Tickets

## Proposed actions

- **G5** `test/kit.test.ts` leaves temp folders. Options: (a) fix the code: make its folders with `tempDir` and register `after(cleanup)`, and add a child run of `test/kit.test.ts` to `test/package-copy.test.ts` asserting its temp folder ends empty · `test/kit.test.ts`, `test/package-copy.test.ts` · check: `npm run test:file -- test/package-copy.test.ts test/kit.test.ts`; (b) move to BACKLOG.md "Next". Chosen: a (JoDi27)

## History

| Round | Date | Outcome | Decision |
| --- | --- | --- | --- |
| 1 | 2026-12-12 | gaps found | approved (JoDi27, 2026-12-12) |
| 2 | 2026-12-12 | gaps found | approved (JoDi27, 2026-12-12) |
