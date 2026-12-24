# 006 · Tasks: Skills served from the bundled kit

## Tasks

- [x] **T1** Load the bundled skills at startup and serve them → AC-6, AC-8
  - files: `src/skills.ts`, `src/server.ts`, `test/skills-startup.test.ts`, `test/package-copy.test.ts`
  - Tests first: the symlink and nameless `SKILL.md` cases on a package copy (plan "Tests"). Add `skills-startup.test.ts` to the child-run list in `test/package-copy.test.ts`.
  - check: `npm run test:file -- test/skills-startup.test.ts test/package-copy.test.ts`

- [x] **T2** [P] Prove the served skills match the bundle on both eras → AC-1, AC-2, AC-3, AC-4, AC-7, AC-9, AC-10
  - files: `test/skills.test.ts`
  - check: `npm run test:file -- test/skills.test.ts`

- [x] **T3** [P] Prove requests outside the skills are refused → AC-5
  - files: `test/skills-security.test.ts`
  - check: `npm run test:file -- test/skills-security.test.ts`

- [x] **T4** Add the skill verifier to the Inspector gate and retire the fixture → AC-11
  - files: `scripts/inspector-gate.mjs`, `fixtures/skills-server.ts` (removed), `scripts/verify-skills.mjs` (removed), `package.json` (drop `verify:skills`), `.github/workflows/ci.yml` (drop the `skills` job and its `ci-ok` line), `README.md`, `CHANGELOG.md`
  - check: `npm run gate:inspector`

- [x] **T5** Prove the gate fails when the skills step fails → AC-11
  - files: `test/inspector.check.ts`
  - Adds the case from the plan's "Inspector gate": the gate against `fixtures/no-elicit-server.ts` passes `tools/list`, then fails on `skills/list`, and stderr names the legacy era and the method.
  - check: `npm run test:inspector`

### A1 · Follow-up from verify round 1

- [x] **T6** Refuse to start when a bundled skill folder isn't served → AC-6, AC-8 (A1/G1)
  - files: `src/skills.ts`, `test/skills-startup.test.ts`, `CHANGELOG.md`
  - refs: "Skills module (`src/skills.ts`)", "A1 · Verify round 1", A1-1, A1-2
  - Tests first, on a package copy: `plan/SKILL.md` deleted; `plan/SKILL.md` renamed to `skill.txt`; `kit/skills/` emptied but still there. Each must exit 1 with empty stdout and stderr saying "can't be served"; the first two name `plan`, the third says no skills were found. A symlink directly under `kit/skills/` still exits 1, and stderr doesn't say "skipped".
  - No AC names the missing `SKILL.md` and empty folder cases: they prove R7, so record their evidence there in the next verify report.
  - check: `npm run test:file -- test/skills-startup.test.ts`

- [x] **T7** Prove `resources/directory/read` answers for a real skill, and refuse a literal backslash → AC-5 (A1/G3)
  - files: `test/skills-security.test.ts`
  - refs: "Tests", "A1 · Verify round 1", D4
  - On both eras: `resources/directory/read` of `skill://jsdd/verify` returns exactly `skill://jsdd/verify/SKILL.md` and `skill://jsdd/verify/references`. Add `skill://jsdd/verify/..\..\bin\jsdd` (literal backslashes) to the refused URIs.
  - check: `npm run test:file -- test/skills-security.test.ts`

- [x] **T8** Bring the README up to date with the skills check → AC-8 (A1/G2)
  - files: `README.md`, `scripts/check-docs.mjs`
  - refs: "A1 · Verify round 1", A1-3
  - First make `check-docs.mjs` require the text `a bundled skill can't be served` in the README, and reject `an empty server builds and runs` and `writes one line to stderr`; see it fail on all three. Then, in "Startup check": add that message to the table (reinstall `jsdd-mcp`, or run `npm run build` in a checkout), say the server also loads the bundled skills before answering, and say it writes "a message", not "one line". In the status note, replace "an empty server builds and runs" with a server that serves the kit's skills but has no tools yet.
  - check: `npm run check:docs`

## Evidence

| Acceptance criterion | Result | Evidence (test, command output, manual check) |
| --- | --- | --- |
| AC-1 | pass | `test/skills.test.ts` "serves every bundled skill exactly as bundled" (legacy, modern): extension declared |
| AC-2 | pass | Same test: one entry per `kit/skills` folder (9), `name` and `description` as in each `SKILL.md` |
| AC-3 | pass | Same test: exact file set, sha256 and size recomputed from the bundled bytes |
| AC-4 | pass | Same test: every listed file read back and compared byte for byte |
| AC-5 | pass | `test/skills-security.test.ts` (legacy, modern): 8 URIs × 3 methods refused with an error and no result, after a directory read that succeeds. Extra manual probe on 2025-11-25 in round 1: 10 more URIs × 3 methods, all refused |
| AC-6 | pass | `test/skills-startup.test.ts` symlink case: exit 1, empty stdout, stderr names `verify/references/leak.md` |
| AC-7 | pass | `test/skills.test.ts` "connects a client that declares no Skills extension" (legacy, modern). `listTools()` is answered by the client itself; `resources/list` reaches the server (Deviation A1/G4) |
| AC-8 | pass | `test/skills-startup.test.ts` nameless `SKILL.md` case: exit 1, empty stdout, stderr names `plan/SKILL.md` |
| AC-9 | pass | `test/skills.test.ts`: every URI starts with `skill://jsdd/<skill>/` and reads back its file |
| AC-10 | pass | `test/skills.test.ts`: `resources/list` is exactly the 9 `SKILL.md` URIs |
| AC-11 | pass | `npm run gate:inspector`: "Verified 9 skills and 13 files: no conformance errors." on both eras; `npm run test:inspector` 3/3 (failure paths); `inspector` job green on all three OSes in PR run 50658109245, before amendment A1 |
