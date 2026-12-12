# 004 · Verify report: Repository layout, build, test command, and CI

**Round:** 1 · **Date:** 2026-12-12 · **Git range:** origin/main..df36e64 (`[004]` commits)
**Outcome:** gaps found
**Decision:** approved (JoDi27, 2026-12-12)
**Planned as:** A1 in plan.md

## Acceptance criteria

| AC | Result | Evidence | Gap |
| --- | --- | --- | --- |
| AC-1 | pass | CI run 49029304918: `test` legs on macOS and Linux run from a fresh checkout. A local fresh clone builds and passes 12 tests. | |
| AC-2 | pass | `fetch-kit.test.ts`; `npm run check:kit`; CI clean-tree step; fresh clone `git status --porcelain` empty | |
| AC-3 | pass | `fetch-kit.test.ts`: mismatch over an old bundle, and HTTP 404 | |
| AC-4 | pass | `server.test.ts`: 5 legacy revisions and 2026-07-28; exit 0 on stdin close (Deviation T3) | |
| AC-5 | pass | 14 CI jobs green; ruleset 29382608 requires `ci-ok` on `main`, no bypass actors | |
| AC-6 | pass | `npm run check:package` reports kit 0.12.2; `check-package.test.ts` proves the failure path | |
| AC-7 | pass | `npm run verify:skills`: 9 skills, 13 files, no conformance errors, digests required | |
| AC-8 | pass | `npm run check:node-lines`: 22, 24, 26 on 2026-12-12 | |
| AC-9 | pass, weak proof | DEC-14, BACKLOG tick, scanner passes, manual grep clean | G1 |
| AC-10 | pass | constitution names `npm test`; `npm run check:docs`; full suite | |

Full suite: `jsdd suite 004` passed (12 tests), recorded in `suite-result.txt`.

## Requirements

| R | Verdict | Where | Gap |
| --- | --- | --- | --- |
| R1 | delivered | package.json scripts `build`, `test`; README "Develop"; ci.yml `test` job | |
| R2 | delivered | scripts/fetch-kit.mjs; package.json `files`; .gitignore | |
| R3 | delivered | scripts/fetch-kit.mjs `fail()` removes `kit.tmp` and `kit`; message names both checksums | |
| R4 | delivered | src/server.ts `serveStdio` | |
| R5 | delivered | ci.yml three-OS matrix and `ci-ok`; ruleset 29382608 | |
| R6 | delivered | scripts/check-package.mjs; ci.yml `package` job | |
| R7 | delivered | fixtures/skills-server.ts; scripts/verify-skills.mjs; ci.yml `skills` job | |
| R8 | delivered | package.json `engines`; ci.yml matrix; scripts/check-node-lines.mjs | |
| R9 | delivered | kit-pin.json is the only source; DEC-14; scripts/check-kit-version-source.mjs | G1: the guard only partly enforces it |
| R10 | delivered | specs/constitution.md "Project specifics" | |

## Unrequested behavior

- package.json has a `bin` entry (`jsdd-mcp` → `dist/server.js`) that neither the plan nor an R mentions, plus metadata (`description`, `license`, `repository`). (G4)
- src/server.ts exports `serverName`, which is left over from the T1 stub and unused. (G4)

## Plan drift

- tsconfig.test.json doesn't include `scripts/`, so the `.mjs` scripts aren't type-checked. (G2)
- fetch-kit.mjs buffers the download in memory before hashing, instead of streaming it to a temp file. The result is the same. (G3)
- The plan's Requirement coverage for R7 names `test/fixtures/skills-server.ts`, but the Layout and the code use `fixtures/skills-server.ts`. (G3)
- check-package.mjs writes a minimal package.json instead of running `npm init -y`. This is trivial. (G3)

## Tickets

## Proposed actions

- **G1** The AC-9 scanner misses kit-shaped versions in identifiers such as `JSDD_VERSION=v0.12.2`, `KIT_VERSION: 0.12.2`, and `kitVersion = "0.12.2"`. The `(?![\w-])` boundary rejects `_` and letters. Confirmed by a probe on 2026-12-12. Options:
  - (a) Fix the code: loosen the boundary while keeping the `jsdd-mcp` exclusion, and add a `--root` argument and `test/check-kit-version-source.test.ts`, which writes those forms into a temp tree and expects exit 1. Check: `npm run test:file -- test/check-kit-version-source.test.ts` → AC-9 (R9). *Recommended.*
  - (b) Move to BACKLOG.md: "harden the kit-version scanner".
  - Chosen: a (JoDi27)
- **G2** `tsconfig.test.json` doesn't cover `scripts/`. Options:
  - (a) Record a Deviation for T1: the scripts are plain `.mjs`, proven by running them in tests and CI. *Recommended.*
  - (b) Fix the code: add `allowJs`, `checkJs`, and `scripts` to tsconfig.test.json. Check: `npm run typecheck`.
  - Chosen: a (JoDi27)
- **G3** Record a Deviation for T2 and T4: fetch-kit buffers the download in memory, and check-package writes its own package.json. Correct the plan's R7 coverage path to `fixtures/skills-server.ts`. Kept (JoDi27).
- **G4** The `bin` entry and the unused `serverName` export. Options:
  - (a) Record a Deviation for T1 that keeps `bin`, because DEC-13's `npx jsdd-mcp` needs it, and remove the unused export in a follow-up task. *Recommended.*
  - (b) Fix the code: remove both.
  - Chosen: a (JoDi27)

## History

| Round | Date | Outcome | Decision |
| --- | --- | --- | --- |
| 1 | 2026-12-12 | gaps found | approved (JoDi27) |
