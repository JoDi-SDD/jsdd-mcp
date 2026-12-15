# 006 · Tasks: Skills served from the bundled kit

## Tasks

- [x] **T1** Load the bundled skills at startup and serve them → AC-6, AC-8
  - files: `src/skills.ts`, `src/server.ts`, `test/skills-startup.test.ts`, `test/package-copy.test.ts`
  - Tests first: the symlink and nameless `SKILL.md` cases on a package copy (plan "Tests"). Add `skills-startup.test.ts` to the child-run list in `test/package-copy.test.ts`.
  - check: `npm run test:file -- test/skills-startup.test.ts test/package-copy.test.ts`

- [ ] **T2** [P] Prove the served skills match the bundle on both eras → AC-1, AC-2, AC-3, AC-4, AC-7, AC-9, AC-10
  - files: `test/skills.test.ts`
  - check: `npm run test:file -- test/skills.test.ts`

- [ ] **T3** [P] Prove requests outside the skills are refused → AC-5
  - files: `test/skills-security.test.ts`
  - check: `npm run test:file -- test/skills-security.test.ts`

- [ ] **T4** Add the skill verifier to the Inspector gate and retire the fixture → AC-11
  - files: `scripts/inspector-gate.mjs`, `fixtures/skills-server.ts` (removed), `scripts/verify-skills.mjs` (removed), `package.json` (drop `verify:skills`), `.github/workflows/ci.yml` (drop the `skills` job and its `ci-ok` line), `README.md`, `CHANGELOG.md`
  - check: `npm run gate:inspector`

- [ ] **T5** Prove the gate fails when the skills step fails → AC-11
  - files: `test/inspector.check.ts`
  - Adds the case from the plan's "Inspector gate": the gate against `fixtures/no-elicit-server.ts` passes `tools/list`, then fails on `skills/list`, and stderr names the legacy era and the method.
  - check: `npm run test:inspector`

## Evidence

| Acceptance criterion | Result | Evidence (test, command output, manual check) |
| --- | --- | --- |
| AC-1 | | |
| AC-2 | | |
| AC-3 | | |
| AC-4 | | |
| AC-5 | | |
| AC-6 | | |
| AC-7 | | |
| AC-8 | | |
| AC-9 | | |
| AC-10 | | |
| AC-11 | | |
