# 006 · Verify report: Skills served from the bundled kit

**Round:** 1 · **Date:** 2026-12-24 · **Git range:** 26e5917^..08562e6 (the `[006]` commits, merged in PR #10)
**Outcome:** gaps found
**Decision:** approved (JoDi27, 2026-12-24)
**Planned as:** A1 in plan.md

## Acceptance criteria

| AC | Result | Evidence | Gap |
| --- | --- | --- | --- |
| AC-1 | pass | `test/skills.test.ts`, both eras | none |
| AC-2 | pass | `test/skills.test.ts`, 9 skills against the folders and frontmatter on disk | none |
| AC-3 | pass | `test/skills.test.ts`, file set, sha256 and size recomputed from disk | none |
| AC-4 | pass | `test/skills.test.ts`, every file byte for byte | none |
| AC-5 | pass | `test/skills-security.test.ts`, 7 URIs × 3 methods × 2 eras; manual probe of 10 more URIs × 3 methods, all refused | G3 (test strength) |
| AC-6 | pass | `test/skills-startup.test.ts` symlink case | none |
| AC-7 | pass | `test/skills.test.ts` client without the extension, both eras | G4 (drift) |
| AC-8 | pass | `test/skills-startup.test.ts` nameless `SKILL.md` case | none |
| AC-9 | pass | `test/skills.test.ts` | none |
| AC-10 | pass | `test/skills.test.ts` | none |
| AC-11 | pass | `npm run gate:inspector` on both eras; `npm run test:inspector` 3/3; `inspector` job on all three OSes (PR run 50658109245) | none |

Full suite: `jsdd suite 006` passed (69 tests, 0 skipped) on 08562e6. CI: every job passed on the PR head, whose tree is the merge's. The run on `main` after the merge (51098911166) is red because GitHub assigned no runner to four macOS jobs; no test failed.

## Requirements

| R | Verdict | Where | Gap |
| --- | --- | --- | --- |
| R1 | delivered | `src/server.ts:26` | none |
| R2 | delivered | `src/skills.ts:12` | none for the pinned bundle; see G1 |
| R3 | delivered | `src/skills.ts:12` | none |
| R4 | delivered | `src/skills.ts:12` | none |
| R5 | delivered | `src/skills.ts:12` (lookup in a fixed set of catalog entries) | none |
| R6 | delivered | `src/server.ts:24-28` | none |
| R7 | partial | `src/skills.ts:11-26`, `src/server.ts:17-20` | G1 |
| R8 | delivered | `src/skills.ts:13` | none |
| R9 | delivered | `src/server.ts:26` | none |
| R10 | delivered | `scripts/inspector-gate.mjs:21-43`, `.github/workflows/ci.yml` `inspector` job | none |

## Unrequested behavior

None that needs action. Attaching the catalog also registers a `skill://jsdd/{+path}` resource template, which comes with plan D1.

## Plan drift

- D2 says strict loading turns every skill problem into an error. It doesn't for a folder with no `SKILL.md` (G1).
- The plan's AC-7 test "gets `tools/list`" from the server; the client answers it locally, because the server has no tools yet. Not recorded in Deviations (G4).

## Tickets

## Proposed actions

- **G1** A skill folder with no `SKILL.md` is dropped silently and the server starts (reproduced on a package copy: with `plan/SKILL.md` deleted or renamed, 8 skills served, exit 0, nothing on stderr; with `skills/` emptied, no skills served, exit 0, only a warning on stderr). Options: (a, recommended) fix the code: after loading, compare the folders in `<kit>/skills` with the catalog, and refuse to start, naming any folder not served, or when there are no skills; also strip the SDK's "(skipped)" note, as "(skill skipped)" is today · `src/skills.ts`, `test/skills-startup.test.ts` · check: `npm run test:file -- test/skills-startup.test.ts` with a deleted `SKILL.md` and an emptied `skills/` → R7; (b) change the spec: narrow R7 to the problems the SDK reports. Chosen: a (JoDi27)
- **G2** fix the docs: the README's "Startup check" section doesn't list the "a bundled skill can't be served" message and says failures are one line, and its status note still says "an empty server" · `README.md` · check: manual: the section lists the message → R7
- **G3** fix the test: add a successful `resources/directory/read` of `skill://jsdd/verify`, so the refusals can't pass just because the method is missing (it works today, checked by hand), and a literal-backslash URI · `test/skills-security.test.ts` · check: `npm run test:file -- test/skills-security.test.ts` → AC-5 (R5)
- **G4** AC-7's tool listing never reaches the server. Options: (a, recommended) record a Deviation in plan.md: the server has no tools yet, `resources/list` proves the connection, and the next spec adds tools; (b) fix the test: send a raw `tools/list` and assert the server's reply. Chosen: a (JoDi27)

## History

| Round | Date | Outcome | Decision |
| --- | --- | --- | --- |
| 1 | 2026-12-24 | gaps found | approved (JoDi27) |
