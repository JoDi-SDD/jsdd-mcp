# 006 · Verify report: Skills served from the bundled kit

**Round:** 2 · **Date:** 2026-12-24 · **Git range:** 26e5917^..08562e6 (merged in PR #10) and amendment A1, 08562e6..8ed4206
**Outcome:** converged
**Decision:** none needed
**Planned as:** none needed (round 1's gaps: A1 in plan.md)

## Acceptance criteria

| AC | Result | Evidence | Gap |
| --- | --- | --- | --- |
| AC-1 | pass | `test/skills.test.ts`, both eras | none |
| AC-2 | pass | `test/skills.test.ts`, 9 skills against the folders and frontmatter on disk | none |
| AC-3 | pass | `test/skills.test.ts`, file set, sha256 and size recomputed from disk | none |
| AC-4 | pass | `test/skills.test.ts`, every file byte for byte | none |
| AC-5 | pass | `test/skills-security.test.ts`, 8 URIs × 3 methods × 2 eras, and a directory read that succeeds | none |
| AC-6 | pass | `test/skills-startup.test.ts` symlink case | none |
| AC-7 | pass | `test/skills.test.ts` client without the extension, both eras; `listTools()` limit recorded as Deviation A1/G4 | none |
| AC-8 | pass | `test/skills-startup.test.ts` nameless `SKILL.md` case | none |
| AC-9 | pass | `test/skills.test.ts` | none |
| AC-10 | pass | `test/skills.test.ts` | none |
| AC-11 | pass | `npm run gate:inspector` on both eras; `npm run test:inspector` 3/3; `inspector` job on all three OSes (PR run 50658109245, before A1) | none |

Full suite: `jsdd suite 006` passed (73 tests, 0 skipped) on 8ed4206, on macOS with Node 26. `gate:inspector`, `test:inspector`, `check:docs` and `typecheck` pass there too. CI has not run amendment A1 yet: its new startup tests, one of which makes a symlink, first run on Windows and Linux in the pull request.

## Requirements

| R | Verdict | Where | Gap |
| --- | --- | --- | --- |
| R1 | delivered | `src/server.ts:26` | none |
| R2 | delivered | `src/skills.ts:37-44` | none |
| R3 | delivered | `src/skills.ts:37` | none |
| R4 | delivered | `src/skills.ts:37` | none |
| R5 | delivered | `src/skills.ts:37` (lookup in a fixed set of catalog entries) | none |
| R6 | delivered | `src/server.ts:24-28` | none |
| R7 | delivered | `src/skills.ts:16-31,43-47`, `src/server.ts:16-20`; `test/skills-startup.test.ts` symlink inside a skill and directly under `skills/`, no `name`, `SKILL.md` deleted, renamed, and `skills/` emptied | none |
| R8 | delivered | `src/skills.ts:10,38` | none |
| R9 | delivered | `src/server.ts:26` | none |
| R10 | delivered | `scripts/inspector-gate.mjs:21-43`, `.github/workflows/ci.yml` `inspector` job | none |

## Unrequested behavior

None that needs action. Attaching the catalog also registers a `skill://jsdd/{+path}` resource template, which comes with plan D1.

## Plan drift

None unrecorded.

Round-1 gaps: G1 closed by T6 (its four new tests failed before the fix), G2 by T8, G3 by T7, G4 by the Deviations row A1/G4.

## Tickets

## Proposed actions

None. Notes that are not gaps:

- A reference file deleted from a skill folder isn't noticed: the skill is served with a shorter manifest. Like a whole folder deleted (plan A1, Risks), detecting it needs a file list for the bundle.
- `npm run check:docs` is not run in CI, so the README text is proven now but not guarded.

## History

| Round | Date | Outcome | Decision |
| --- | --- | --- | --- |
| 1 | 2026-12-24 | gaps found | approved (JoDi27) |
| 2 | 2026-12-24 | converged | none needed |
