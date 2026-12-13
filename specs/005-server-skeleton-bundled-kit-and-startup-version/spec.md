---
id: 005
title: "Server skeleton, bundled kit, and startup version check"
type: feature
status: done
phase: 1
depends_on: ["004"]
refs: ["PLAN.md Phase 1: Server skeleton, bundled kit, and startup version check", "FR-KIT-01", "FR-KIT-02"]
updated: 2026-12-13
---

# 005 · Server skeleton, bundled kit, and startup version check

## Problem

Spec 004 left an empty server that answers a connection on both protocol eras, and a build that fetches the pinned kit into the package. Nothing yet ties the running server to that kit. The server never runs the bundled `bin/jsdd`, and nothing checks that the kit it finds is the version it was built and tested against. If an install is broken, or its kit is missing or swapped, the failure would show up later as a confusing tool error instead of a clear message at startup. Every Phase 1 tool calls `bin/jsdd`, so this check comes first (P2, DEC-14).

The skeleton also needs the client gate from spike 003: MCP Inspector, scripted in CI, checks the server's tool list on both protocol eras. It also checks that a 2025-era client still gets elicitation through the SDK's compatibility layer. Later specs add to what that gate checks.

This spec delivers the PLAN.md Phase 1 item "Server skeleton, bundled kit, and startup version check". It covers FR-KIT-01 and FR-KIT-02.

## Scope

**In:**

- The server finds its bundled kit (`skills/`, `bin/jsdd`, `templates/`, `starters/`) inside its own installed package. It never uses a kit found elsewhere on the machine.
- A startup check: the server asks the bundled `bin/jsdd` for its version and refuses to start, with a clear message, unless that version is the pinned one (DEC-14).
- Clear startup failures when the bundle is incomplete, when no `bash` is available to run `bin/jsdd`, or when the version can't be read.
- A CI gate driven by MCP Inspector against the real server on both protocol eras (`legacy` and `modern`). It checks the tool list in strict mode.
- A CI check that a 2025-11-25 client gets a form elicitation round trip through the SDK's compatibility layer. The skeleton has no tool that elicits, so the check uses a test-only fixture server on the project's SDK, as spec 004 did for the skill verifier.

**Out:**

- Serving skills (FR-SKL, NFR-SEC-01): PLAN.md Phase 1 "Skills served from the bundled kit". That spec adds `skills/list --verify --require-digests` on both eras to this spec's Inspector gate. Until then, spec 004's skill verifier check on a fixture server keeps running.
- Any tool (status, coverage, claims): later Phase 1 specs. This spec adds no tools.
- The Milestone 1 client checks (the `mcpdo` form and URL elicitation script, Codex interactive, `codex exec`): they need the status, claim and tick tools, so they are their own PLAN.md Phase 1 item, last in Milestone 1.
- A way to skip or override the version check. A kit other than the pinned one is untested (DEC-14).
- Releasing the package to npm: the first release, with ND-05.

## User scenarios

### S1 · Developer starts the server in a client

A developer adds the server to their MCP client and wants it to start and answer, so they can use the kit's tools in their project.

1. The client launches the server over stdio.
2. The server finds its bundled kit and confirms it is the pinned version.
3. The server answers the client's connection request, on whichever protocol era the client uses.

### S2 · Broken install

A developer's install is damaged: the bundled kit is missing, it is a different version, or Git Bash is missing on Windows. They want to learn what is wrong right away, not halfway through a task.

1. The client launches the server.
2. The server exits before it serves anything and writes a message that names the problem and how to fix it.
3. The client shows the server as failed, and its log holds the message.

### S3 · Contributor opens a pull request

A contributor changes the server and wants CI to say whether it still works in real clients on both protocol eras.

1. CI builds the server and runs MCP Inspector against it on both eras.
2. CI runs the 2025-era elicitation check.
3. The pull request shows a pass or a fail, with the Inspector output for any failure.

## Requirements

- **R1** (FR-KIT-01) The server shall use the kit bundled in its own installed package (`skills/`, `bin/jsdd`, `templates/`, `starters/`) and no other copy of the kit on the machine.
- **R2** (FR-KIT-02) When the server starts, the server shall get the bundled kit's version from the bundled `bin/jsdd` in its machine-readable form, before it answers any client request.
- **R3** (FR-KIT-02) If the bundled kit's version is not the pinned version, then the server shall exit with a non-zero code without answering any request, and write a message naming both versions and saying the install should be reinstalled or rebuilt.
- **R4** (FR-KIT-02) If any of the four bundled kit folders or files is missing, then the server shall exit with a non-zero code without answering any request, and write a message naming what is missing.
- **R5** (FR-KIT-02) If no `bash` can be found to run the bundled `bin/jsdd`, then the server shall exit with a non-zero code without answering any request, and write a message saying `bash` is required (Git Bash on Windows).
- **R6** (FR-KIT-02) If the bundled `bin/jsdd` fails, or its output gives no readable version, then the server shall exit with a non-zero code without answering any request, and write a message that includes the end of its error output.
- **R7** When the version check passes, the server shall answer a client on each supported protocol era as it does today (specs/004 R4), and shall write nothing to its standard output that is not a protocol message.
- **R8** When a pull request is opened or updated, CI shall run MCP Inspector's tool list in strict mode against the built server on the `legacy` and `modern` eras, and fail on any Inspector error.
- **R9** When a pull request is opened or updated, CI shall check that a client speaking the 2025-11-25 revision completes a form elicitation round trip with a server built on the project's SDK, and fail when it does not.

## Acceptance criteria

- **AC-1** (R1) Given the packed package installed into a clean folder, and a different kit version earlier on `PATH` or in the working folder, when the server starts, then it reports the pinned version and answers a client.
- **AC-2** (R2, R7) Given the built server with its bundled kit, when a test client connects on each supported protocol revision, then the server answers with its name and version, and every line on its standard output is a protocol message.
- **AC-3** (R3) Given a bundle whose `bin/jsdd` reports a different version from the pin, when the server starts, then it exits non-zero before answering an `initialize` or `server/discover` request, and its error output names both versions and the reinstall advice.
- **AC-4** (R4) Given a bundle with each of `skills/`, `bin/jsdd`, `templates/` and `starters/` removed in turn, when the server starts, then it exits non-zero without answering, and its error output names the missing item.
- **AC-5** (R5) Given an environment where no `bash` can be found, when the server starts, then it exits non-zero without answering, and its error output says `bash` is required and names Git Bash for Windows.
- **AC-6** (R6) Given a bundled `bin/jsdd` that exits with an error, and one that prints output with no version, when the server starts, then it exits non-zero without answering, and its error output includes the script's last lines of error output.
- **AC-7** (R8) Given CI on a pull request, when the Inspector gate runs, then it runs `tools/list --strict` against the built server on both `legacy` and `modern`, it passes on the current server, and the job fails when Inspector reports an error.
- **AC-8** (R9) Given CI on a pull request, when the elicitation check runs, then MCP Inspector in `legacy` era on revision 2025-11-25 receives a form elicitation request, answers it, and the server sees the answer. The job fails if any step does not happen.

## Capability changes

| Row | Change | Requirements |
| --- | --- | --- |
| FR-KIT-01 | adds | R1 |
| FR-KIT-02 | adds | R2, R3, R4, R5, R6 |

## Open questions

- Q: PLAN.md puts `skills/list --verify --require-digests` in this item's gate, but the skeleton serves no skills. Where does that check go? A: The skills spec adds it, on both eras, to this spec's Inspector gate. (owner, 2026-12-12)
- Q: The skeleton has no tool that elicits. How is the 2025-era elicitation check proven? A: With a test-only fixture server on the project's SDK, driven by Inspector in `legacy` era on 2025-11-25. (owner, 2026-12-12)
- Q: Where do the Milestone 1 client checks go? A: Their own Phase 1 spec, after the claims and ticking spec, as a new PLAN.md item. (owner, 2026-12-12)

## Changelog

- 2026-12-12 Created.
- 2026-12-12 Clarified: skills verifier moves to the skills spec, elicitation check uses a fixture server, Milestone 1 client checks get their own spec.
- 2026-12-12 Approved (by JoDi27, by running /jsdd:plan).
- 2026-12-12 Planned: plan.md and tasks.md (7 tasks).
- 2026-12-12 Implementing (plan approved by JoDi27, by running /jsdd:implement).
- 2026-12-12 Verification round 1 found gaps; fixes approved, see verify-report.md.
- 2026-12-12 Amendment A1 planned for verification round 1 (T8, Deviations A1/G1 and A1/G3, BACKLOG item for G2); reviewed by sdd-reviewer, findings applied.
- 2026-12-12 Implementing amendment A1 (approved by JoDi27, by running /jsdd:implement).
- 2026-12-12 Verification round 2 found gaps; fixes approved, see verify-report.md.
- 2026-12-12 Amendment A2 planned for verification round 2 (T9); reviewed by sdd-reviewer, findings applied.
- 2026-12-12 Implementing amendment A2 (approved by JoDi27, by running /jsdd:implement).
- 2026-12-13 Verified (round 3, converged) and closed. FR-KIT-01 and FR-KIT-02 merged into docs/capabilities/kit.md.
