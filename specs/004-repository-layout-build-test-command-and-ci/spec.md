---
id: 004
title: "Repository layout, build, test command, and CI"
type: feature
status: done
phase: 0
depends_on: []
refs: ["PLAN.md Phase 0 Foundations: Repository layout, build, test command, and CI", "BACKLOG.md ND-04", "NFR-PORT-01"]
updated: 2026-12-12
---

# 004 · Repository layout, build, test command, and CI

## Problem

The repository holds only docs, specs, and the kit pin (`kit-pin.json`). There is no package, no build, no test command, and no CI. Phase 0 can't close until an empty server builds, passes its test command in CI, and starts against the pinned kit (PLAN.md exit criteria). Every Phase 1 spec needs that groundwork, plus a test command the constitution can name.

This spec delivers the PLAN.md Phase 0 Foundations item "Repository layout, build, test command, and CI". It covers NFR-PORT-01 for the build and CI, and settles ND-04 (how the supported kit range is declared). The language, SDK, and shipping choices are already settled by DEC-12 and DEC-13.

## Scope

**In:**

- A package layout for the server, with a build and a single test command that a contributor runs locally and CI runs on every pull request.
- A build step that fetches the kit release named by the pin, verifies it against the pin's checksum, and places it where the package includes it (DEC-13).
- An empty server: it starts over stdio and answers an MCP client's connection request.
- CI on macOS, Linux, and Windows with Git Bash, all three required to merge. This brings Windows forward from spike 002 Q10's "before 1.0".
- Two packaging checks from spike 002: the packed and installed package still runs the bundled `bin/jsdd version --json`, and a minimal server serving the bundled `skills/` passes MCP Inspector's skill verifier.
- The test command written into `specs/constitution.md` "Project specifics".
- ND-04 settled and moved to Decided in `docs/decisions.md`.

**Out:**

- The startup check that refuses a kit version outside the supported range (FR-KIT-02): Phase 1 "Server skeleton, bundled kit, and startup version check". This spec only decides how the range is declared.
- Serving skills as a product feature (FR-SKL): Phase 1. The skill verifier check here uses a throwaway minimal server in the test suite.
- Any tool (status, coverage, claims): Phase 1.
- Publishing to npm and the release workflow: the first release, with ND-05.
- `.mcpb` bundle: BACKLOG.md "Next".

## User scenarios

### S1 · Contributor builds and tests locally

A contributor wants to clone the repository and run the build and tests with one command each, so they can change the server with confidence.

1. They install the documented Node.js version and Git Bash (on Windows).
2. They run the build: it fetches the pinned kit, verifies it, and builds the server.
3. They run the test command and see it pass.

### S2 · Pull request checked in CI

A contributor opens a pull request and wants CI to tell them whether it builds and passes on every supported platform before review.

1. CI runs the build and the test command on macOS, Linux, and Windows with Git Bash.
2. CI runs the packaging checks.
3. The pull request shows a pass or fail per platform.

### S3 · Kit pin changed

A maintainer bumps the kit pin to a new release and wants the build to refuse a kit that does not match the pin, so a tampered or wrong download never ships.

1. They edit the pin's version, URL, and checksum.
2. The build fetches and verifies the new kit, or fails with a message naming the mismatch.

## Requirements

- **R1** The repository shall provide one build command and one test command, documented in the README, that run the same way locally and in CI.
- **R2** When the build runs, the build shall fetch the kit release named in the pin, verify it against the pin's checksum, and place its bundle where the package includes it, outside version control.
- **R3** If the downloaded kit's checksum does not match the pin, then the build shall fail with a message naming the expected and actual checksums, and leave no bundle in place.
- **R4** When an MCP client connects to the built server over stdio, the server shall answer the client's connection request with its server information, for every protocol revision the server supports.
- **R5** (NFR-PORT-01) When a pull request is opened or updated, CI shall run the build and the test command on macOS, Linux, and Windows with Git Bash, and a pull request shall merge only when every one of these jobs passes.
- **R6** When CI runs, CI shall pack the package, install it into a clean folder, and run the bundled `bin/jsdd version --json` from the installed copy, failing if it does not report the pinned version.
- **R7** When CI runs, CI shall start a minimal server that serves the bundled `skills/` and check it with MCP Inspector's skill verifier, failing on any verifier error.
- **R8** The repository shall declare as supported every Node.js LTS release line still under upstream maintenance, and CI shall run the test command on each of them.
- **R9** The supported kit range shall be declared as exactly one kit version, the one in the pin file, with no second place that states it; this is recorded in `docs/decisions.md` as a DEC row settling ND-04.
- **R10** The test command shall be written into `specs/constitution.md` "Project specifics", replacing "TBD".

## Acceptance criteria

- **AC-1** (R1) Given a fresh clone on macOS or Linux with the documented Node.js, when a contributor runs the build command and then the test command from the README, then both succeed.
- **AC-2** (R2) Given a clean clone, when the build runs, then the bundle folder holds `skills/`, `bin/jsdd`, `templates/`, and `starters/` from the pinned release, and `git status` shows no new tracked or untracked files outside ignored paths.
- **AC-3** (R3) Given a pin whose checksum is altered, when the build runs, then it exits non-zero, its message shows both checksums, and no bundle folder exists afterwards.
- **AC-4** (R4) Given the built server, when a test client connects over stdio with each supported protocol revision, then the server answers with its name and version, and the process exits with code 0 when stdin closes.
- **AC-5** (R5) Given a pull request, when CI runs, then there is a job for each of macOS, Linux, and Windows with Git Bash that runs the build and the test command, and each reports pass or fail on the pull request; a pull request with any of them failing cannot merge.
- **AC-6** (R6) Given CI, when the packaging job runs, then the installed package's bundled `bin/jsdd version --json` reports the version in the pin, and the job fails when it does not.
- **AC-7** (R7) Given CI, when the skill verifier job runs, then MCP Inspector's skill verifier reports no errors for the bundled `skills/`, and the job fails when it does.
- **AC-8** (R8) Given the package metadata, then its declared Node.js versions are exactly the LTS lines under upstream maintenance on the day the spec is verified, and CI runs the test command on each of them.
- **AC-9** (R9) Given `docs/decisions.md`, then ND-04 is no longer under Still open, a DEC row states that the supported range is the single version in the pin file, the BACKLOG.md ND-04 item is ticked with a link to this spec, and no code, script, package metadata, or CI file states a kit version (project docs and the changelog may mention one).
- **AC-10** (R10) Given `specs/constitution.md`, then "Project specifics" names the test command, and running it passes.

## Capability changes

| Row | Change | Requirements |
| --- | --- | --- |
| NFR-PORT-01 | adds | R5 |

## Open questions

- Q: Must the Windows with Git Bash job pass for a pull request to merge now, or run without blocking until 1.0? A: Required now, ahead of spike 002 Q10's "before 1.0". (owner, 2026-12-12)
- Q: Which Node.js release lines does v1 support? A: Every LTS line still under upstream maintenance, each dropped at its end of life. (owner, 2026-12-12)
- Q: ND-04, how is the supported kit range declared? A: One pinned version: the pin file is the only place it is stated, and Phase 1's startup check accepts exactly that version. (owner, 2026-12-12)

## Changelog

- 2026-12-12 Created.
- 2026-12-12 Clarified: Windows CI required now, all maintained Node LTS lines, ND-04 settled as one pinned version.
- 2026-12-12 R4 and AC-4 reworded: the 2026-07-28 protocol has no initialize handshake (specs/002-language-and-sdk, Researched), so the server answers whatever connection request each supported revision uses. Dropped "can reach the bundled bin/jsdd" from scope: no R asked for it, and R6 already proves the bundled script runs.
- 2026-12-12 AC-9 narrowed to code, scripts, package metadata, and CI files: docs and the changelog rightly mention the pinned version.
- 2026-12-12 Approved (by JoDi27, by running /jsdd:plan).
- 2026-12-12 Planned: plan.md and tasks.md (9 tasks); reviewed by sdd-reviewer, all findings applied.
- 2026-12-12 Implementing (plan approved by JoDi27, by running /jsdd:implement).
- 2026-12-12 Verification round 1 found gaps; fixes approved, see verify-report.md.
- 2026-12-12 Amendment A1 planned for verification round 1 (T10, T11, and Deviations A1/G2-G4).
- 2026-12-12 Amendment A1 reviewed (sdd-reviewer, findings applied); implementing (approved by JoDi27, "Plan and fix").
- 2026-12-12 Verified (round 2, converged) and closed. NFR-PORT-01 merged into docs/capabilities/nfr-port.md.
