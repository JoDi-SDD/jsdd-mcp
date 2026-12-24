---
id: 006
title: "Skills served from the bundled kit"
type: feature
status: done
phase: 1
depends_on: ["005"]
refs: ["PLAN.md Phase 1: Skills served from the bundled kit", "FR-SKL-01", "FR-SKL-02", "FR-SKL-03", "NFR-SEC-01"]
updated: 2026-12-24
---

# 006 · Skills served from the bundled kit

## Problem

The server starts against its pinned kit (spec 005), but it serves none of the kit's skills yet. The skills are the kit's playbooks, for example how to specify, plan, implement and verify. A client with the Skills extension can only follow the flow once the server serves them. This is the main thing the MCP channel delivers besides its tools (docs/intent.md), and VS Code with Copilot, the enterprise target, needs it to run the full flow (DEC-15).

The skills must reach the client exactly as the kit ships them (P4), with digests the client can check. Every file a skill refers to must be readable, including the helper-agent prompts in `references/` (kit request #51). Reads must never reach a file outside the skills, whatever URI a client sends (NFR-SEC-01).

This spec delivers the PLAN.md Phase 1 item "Skills served from the bundled kit". It covers FR-SKL-01 to FR-SKL-03 and NFR-SEC-01. It also adds the skill verifier on both protocol eras to the Inspector gate from spec 005.

## Scope

**In:**

- The server declares the Skills extension and answers `skills/list` and `skills/get` for every skill in the bundled kit's `skills/` folder, on both protocol eras.
- Each skill's manifest lists every one of its files with a SHA-256 digest and byte size computed from the bytes served.
- Every file of every bundled skill can be read through `resources/read`, byte for byte as bundled.
- Requests for anything outside the bundled skills are refused: unknown skills, unknown files, and URIs that try to leave the skills folder. This covers `skills/get`, `resources/read`, and `resources/directory/read`, which the Skills extension also serves to list a skill folder's files.
- The Inspector gate gains `skills/list --verify --require-digests` on the `legacy` and `modern` eras, against the real server. Spec 004's fixture skill server and its `skills` CI job are retired, since the real server now covers that check.
- A bundled skill that can't be served (for example a symlink inside it, an invalid `SKILL.md`, or over the size limits) stops the server at startup with a clear message, as an incomplete bundle does (spec 005). A broken install is never half-served.
- Skill resource URIs carry a `jsdd` prefix, `skill://jsdd/<skill>/<path>`, so they stay unique when a client also has another server serving a skill with a generic name such as `plan`. Skill names shown to users don't change.
- Each skill's `SKILL.md` is listed in `resources/list`, so a client without the Skills extension can find and read the playbooks (DEC-17). Reference files are reached from `SKILL.md`, not listed.

**Out:**

- Skills as MCP prompts for clients without the Skills extension: BACKLOG.md "Next" (DEC-17).
- Project files as resources under `jsdd://` (FR-RES-01): BACKLOG.md "Next". NFR-SEC-01 is delivered here only for skill reads and `skills/*`. The `jsdd://` resources add their own allowed paths when they land.
- Any tool (status, coverage, claims): the following Phase 1 specs.
- Changing skill text: the bundled skills are served exactly as they come (P4). Wording changes are kit requests.
- Real-client checks (VS Code with Copilot, Claude Code): BACKLOG.md "Next" v1 client checks.

## User scenarios

### S1 · Developer uses a kit skill in a client with Skills

A developer in an MCP client that supports Skills wants the kit's playbooks available, so the agent follows the kit's flow.

1. The client connects and lists the server's skills.
2. The client gets a skill's manifest and checks each file's digest.
3. The client reads the skill's `SKILL.md` and, when the skill points to one, a reference file.

### S2 · A client asks for something outside the skills

A client, by mistake or on purpose, asks to read a file outside the bundled skills, such as `bin/jsdd`, `kit-pin.json` or a file elsewhere on the machine.

1. The client sends a skill URI with `..` segments, an encoded traversal, an absolute path, or an unknown skill name.
2. The server refuses with an error, and returns no bytes from outside the skills.

### S3 · Contributor opens a pull request

A contributor wants CI to prove that the real server's skills pass the Inspector's verifier on both eras.

1. CI runs the Inspector gate against the built server.
2. The gate checks the tool list and verifies the skills, with digests, on both eras.

## Requirements

- **R1** (FR-SKL-01) The server shall declare the Skills extension to clients on both protocol eras.
- **R2** (FR-SKL-01) When a client calls `skills/list`, the server shall return one entry for each skill folder in the bundled kit's `skills/`, named and described as in that skill's `SKILL.md`.
- **R3** (FR-SKL-01, FR-SKL-02) When a client calls `skills/get` for a bundled skill, the server shall return its manifest, listing every file in the skill's folder, with each file's SHA-256 digest and byte size computed from the bytes it serves.
- **R4** (FR-SKL-03) When a client reads a bundled skill file through `resources/read`, the server shall return the file's bytes exactly as bundled, so they match the manifest's digest and size.
- **R5** (NFR-SEC-01) If a `skills/get`, `resources/read` or `resources/directory/read` request names a skill or file that is not part of a bundled skill, including a URI with `..` segments (plain or percent-encoded), an absolute path, a backslash path, or a symlink, then the server shall refuse the request with an error and return no bytes.
- **R6** While a client has not declared support for the Skills extension, the server shall still connect it and serve everything else as before.
- **R7** (FR-SKL-01) If a bundled skill can't be served, then the server shall exit with a non-zero code at startup, without answering any request, and write a message naming the skill and the problem.
- **R8** (FR-SKL-03) The server shall serve every skill file at a URI of the form `skill://jsdd/<skill>/<path within the skill>`.
- **R9** (FR-SKL-03) When a client calls `resources/list`, the server shall list each bundled skill's `SKILL.md`, and no other skill file.
- **R10** When a pull request is opened or updated, CI shall run MCP Inspector's `skills/list --verify --require-digests` against the built server on the `legacy` and `modern` eras, and fail on any Inspector error.

## Acceptance criteria

- **AC-1** (R1) Given the built server, when a test client connects on a 2025-era revision and on 2026-07-28, then the server's declared capabilities include the Skills extension on both.
- **AC-2** (R2) Given the bundled kit, when a client calls `skills/list`, then the result has exactly one entry per folder in the bundled `skills/`, each with the `name` and `description` from its `SKILL.md`.
- **AC-3** (R3) Given each bundled skill, when a client calls `skills/get`, then the manifest lists exactly the files in that skill's folder, and each digest and size equals the SHA-256 and byte length of the bundled file.
- **AC-4** (R4) Given every file listed in every manifest, when a client reads it through `resources/read`, then the returned bytes equal the bundled file byte for byte.
- **AC-5** (R5) Given each of these requests: an unknown skill name, an unknown file in a known skill, a URI with `../` reaching `bin/jsdd`, the same with `%2e%2e%2f`, a URI with a backslash traversal, and an absolute path, when a client sends it to `skills/get`, `resources/read` or `resources/directory/read`, then the server returns an error, and the response holds no bytes of any file outside the bundled skills.
- **AC-6** (R5, R7) Given a copy of the package where a skill folder holds a symlink to a file outside it, when the server starts, then it exits non-zero before answering any request, its error output names the skill and says it can't be served, and nothing it wrote to stdout holds the linked file's bytes.
- **AC-7** (R6) Given a test client that declares no Skills extension, when it connects and lists tools, then it gets an answer as before.
- **AC-8** (R7) Given a copy of the package where a skill's `SKILL.md` has no `name` in its frontmatter, when the server starts, then it exits non-zero without answering, and its error output names the skill.
- **AC-9** (R8) Given `skills/list` and every manifest, then every URI the server gives for a skill file starts with `skill://jsdd/<skill>/`, and reading such a URI returns that file.
- **AC-10** (R9) Given the built server, when a client calls `resources/list`, then the result lists exactly one `SKILL.md` per bundled skill, at its `skill://jsdd/<skill>/SKILL.md` URI, and no reference files.
- **AC-11** (R10) Given CI on a pull request, when the Inspector gate runs, then it runs `skills/list --verify --require-digests` against the built server on both eras, it passes, and the job fails when the Inspector reports an error.

## Capability changes

| Row | Change | Requirements |
| --- | --- | --- |
| FR-SKL-01 | adds | R1, R2, R3, R7 |
| FR-SKL-02 | adds | R3 |
| FR-SKL-03 | adds | R4, R8, R9 |
| NFR-SEC-01 | adds | R5 |

## Open questions

- Q: If a bundled skill can't be served, should the server refuse to start or serve the rest with a warning? A: Refuse to start, with a clear message naming the skill (R7). (owner, 2026-12-15)
- Q: Should skill URIs carry a `jsdd` prefix? A: Yes: `skill://jsdd/<skill>/<path>` (R8). (owner, 2026-12-15)
- Q: Should skill files appear in `resources/list`? A: Each skill's `SKILL.md`, and no reference files (R9). (owner, 2026-12-15)

## Changelog

- 2026-12-15 Created.
- 2026-12-15 Clarified: refuse to start on an unservable skill, `skill://jsdd/` URIs, each `SKILL.md` in `resources/list`.
- 2026-12-15 Approved (by JoDi27, by running /jsdd:plan).
- 2026-12-15 R5, AC-5 and Scope name `resources/directory/read`, which the Skills extension serves too (found while planning; clarification only).
- 2026-12-15 Planned: plan.md and tasks.md (5 tasks); reviewed by sdd-reviewer, findings applied.
- 2026-12-15 Implementing.
- 2026-12-24 Verification round 1 found gaps; fixes approved, see verify-report.md.
- 2026-12-24 Planned amendment A1: T6 to T8 and one Deviation; reviewed by sdd-reviewer, findings applied.
- 2026-12-24 Implementing amendment A1.
- 2026-12-24 Verified: round 2 converged, every AC passes. Closed.
