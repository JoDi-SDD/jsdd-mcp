---
id: 007
title: "Status and coverage tools"
type: feature
status: done
phase: 1
depends_on: ["005"]
refs: ["PLAN.md Phase 1: Status and coverage tools", "FR-STAT-01", "FR-STAT-02", "FR-STAT-03"]
updated: 2026-12-31
---

# 007 · Status and coverage tools

## Problem

The server serves the kit's skills (spec 006), but it has no tools yet. An agent in an MCP client can read how to work, but it can't ask where the project stands: which specs exist, what is claimed, what comes next, and which requirements still need a spec. Clients without the Skills extension get almost nothing from the server today, and tools are what they are promised (DEC-17).

The answers must be the kit's own. `bin/jsdd` already computes the board and the coverage, so the server returns its verdict and works nothing out itself (P1).

These are also the first tools that read the user's project, so this spec settles which project a server works on. The claim and tick tools that follow use the same rule.

This spec delivers the PLAN.md Phase 1 item "Status and coverage tools". It covers FR-STAT-01 to FR-STAT-03.

## Scope

**In:**

- `get_status`: the spec board as the bundled `bin/jsdd` reports it, with claims, what can be worked on next, spec validity, and the coverage summary.
- `get_coverage`: requirement coverage as the bundled `bin/jsdd` computes it, with the kit's four filters: requirement IDs or groups, phase, priority, and only requirements without a spec.
- The project the server works on: the folder it is started in, or the one its launch configuration names.
- Next steps in client-neutral form: the skill and the spec, never one client's slash command (P4).
- Clear errors when the project isn't set up for the kit, or the kit can't answer.
- The Inspector gate calls both tools on both protocol eras.

**Out:**

- Claiming and ticking (FR-WORK-01 to 03): the next Phase 1 spec.
- Choosing a project on each tool call: not planned. One server works on one project.
- Reporting a phase that PLAN.md doesn't have: the kit returns every requirement for it, with an empty scope. The rule belongs in the kit (P1), so it goes there as a kit request, which this spec doesn't wait for.
- Saving the board to `specs/STATUS.md`: these tools only read.
- Project documents as resources (FR-RES-01): BACKLOG.md "Next".
- Real-client checks with Codex: PLAN.md "Milestone 1 client checks".

## User scenarios

### S1 · Agent asks where the project stands

A developer asks their agent what to work on next, so that they can pick up the right spec.

1. The agent calls `get_status`.
2. It gets every spec with its status, progress and claims, and the list of specs that can be worked on.
3. It tells the developer the next step, from the skill and spec the server names.

### S2 · Agent looks for requirements without a spec

A developer wants to know which Phase 1 Musts still need a spec, so that they can plan the next one.

1. The agent calls `get_coverage` for phase 1, priority Must, only those without a spec.
2. It gets the matching requirements and the totals per priority.

### S3 · Client starts the server outside the project

A developer's client starts servers in a folder that isn't the project, so the developer names the project folder in the server's launch configuration.

1. The client starts the server with the project folder set.
2. Both tools report on that project.

### S4 · Project not set up for the kit

An agent calls a tool in a folder that has no `specs/`.

1. The tool returns an error that says so and names the folder.
2. The server keeps running, and its skills can still be read.

## Requirements

- **R1** (FR-STAT-01) When a client calls `get_status`, the server shall return the project's spec board as the bundled `bin/jsdd` reports it at that moment, changing nothing but what R3 names.
- **R2** (FR-STAT-01) The server shall report claims from the point of view of its own session, so that a claim held by any other session is never shown as the caller's.
- **R3** (FR-STAT-01) Where the kit's next-step text for a spec names a client's slash command, the server shall leave that text out and return the kit's neutral skill and spec for that step; it shall return every other next-step text as the kit gives it. Text a person wrote into a spec, such as why it is parked, is project content and is returned as it is.
- **R4** (FR-STAT-02) When a client calls `get_coverage` without filters, the server shall return the coverage of every requirement, and the summary per priority, as the bundled `bin/jsdd` computes them.
- **R5** (FR-STAT-02) When a client calls `get_coverage` with any combination of requirement IDs or groups, a phase, a priority, and only requirements without a spec, the server shall return what the bundled `bin/jsdd` returns for the same filters, including its scope and warnings.
- **R6** (FR-STAT-02) If a filter value has a form the kit doesn't define (a priority other than M, S, C or W, a phase that isn't a whole number, or an ID or group that isn't written like one), then the server shall refuse the call with an error naming the filter, without running `bin/jsdd`.
- **R7** (FR-STAT-03) Where the launch configuration names a project folder, the server shall work on the project in that folder; otherwise it shall work on the project in the folder it was started in. The project is the one the kit finds from that folder: inside a git repository, the one at the repository's root. No other setting in the server's environment shall point it at another project.
- **R8** (FR-STAT-03) If the project folder doesn't exist, or has no kit project, then the server shall still start, and each of these tools shall return an error that names the folder and the problem.
- **R9** (FR-STAT-01, FR-STAT-02) If `bin/jsdd` fails, doesn't answer in time, or gives an answer that can't be read, then the tool shall return an error with the kit's message or the end of its error output, and the server shall keep answering later requests.
- **R10** (FR-STAT-01, FR-STAT-02) The two tools shall change no project file and no claim, and shall be declared to clients as read-only.
- **R11** (FR-STAT-01, FR-STAT-02) The server shall return each result as structured data and as text holding the same data, so that a client that reads only text gets the full answer.
- **R12** When a pull request is opened or updated, CI shall call both tools through MCP Inspector on the `legacy` and `modern` eras, and fail on any error.

## Acceptance criteria

- **AC-1** (R1) Given a project with specs in several statuses, one with invalid frontmatter, and one claimed, when a client calls `get_status`, then the result equals the bundled `bin/jsdd`'s machine-readable status for that project, apart from the next-step texts R3 leaves out.
- **AC-2** (R1) Given a running server, when a spec's status changes on disk between two `get_status` calls, then the second result shows the new status.
- **AC-3** (R2) Given a claim made with `bin/jsdd` by another session, and a server started with that session's ID in its environment, when a client calls `get_status`, then the claim is shown as held by that session and not as the caller's.
- **AC-4** (R3) Given a spec ready to plan, a spec blocked because its verification was declined, a spec claimed by another session, and a spec parked with a reason that mentions a slash command, when a client calls `get_status`, then the first two have the skill `plan` and their spec ID and no next-step text, the third keeps the text saying who claimed it, the fourth keeps its reason, and no text the kit wrote for a next step contains a slash command.
- **AC-5** (R4) Given a project with requirements that are done, in progress, and without a spec, when a client calls `get_coverage` without filters, then the result equals the bundled `bin/jsdd`'s machine-readable coverage.
- **AC-6** (R5) Given the same project, when a client calls `get_coverage` with each filter alone and with all four together, then each result equals the bundled `bin/jsdd`'s coverage for the same filters; and an ID that matches nothing gives an empty list with the kit's warning.
- **AC-7** (R6) Given priority `Z`, phase `x`, and an ID starting with `--`, when a client calls `get_coverage` with each, then it gets an error naming the filter, and `bin/jsdd` is not run.
- **AC-8** (R7) Given two projects, when the server is started in the first with no project folder set, then both tools report on the first; and when it is started there with the second named in its launch configuration, then both report on the second. This also holds for a folder with a space in its name, for a subfolder of a project's git repository, and when the server's environment holds a kit or git variable that points at another project.
- **AC-9** (R8) Given a folder without `specs/`, and a configured folder that doesn't exist, when the server is started for each, then it starts, its skills can be listed, and both tools return an error naming the folder and the problem.
- **AC-10** (R9) Given a kit whose `bin/jsdd` exits with an error, one that prints something unreadable, and one that never answers, when a client calls either tool, then it gets an error with the kit's message, the end of its error output, or a statement that it timed out; and a following request is answered.
- **AC-11** (R10) Given a project under git, when both tools are called, then no file and no claim has changed, and the tool list marks both as read-only.
- **AC-12** (R11) Given any successful result, then its text parses to the same data as its structured form.
- **AC-13** (R12) Given CI on a pull request, when the Inspector gate runs, then it calls both tools on both eras against the built server and passes, and the job fails when a call returns an error.

## Capability changes

| Row | Change | Requirements |
| --- | --- | --- |
| FR-STAT-01 | adds | R1, R2, R3, R9, R10, R11 |
| FR-STAT-02 | adds | R4, R5, R6, R9, R10, R11 |
| FR-STAT-03 | adds | R7, R8 |

## Open questions

- Q: How does the server know which project to report on? A: The folder it is started in, or a project folder named in its launch configuration (R7). (owner, 2026-12-31)
- Q: The kit's next-step text can name one client's slash command. What should `get_status` return? A: Leave that text out and keep the kit's neutral skill and spec; pass the rest on as is (R3). (owner, 2026-12-31)
- Q: Which filters should `get_coverage` accept? A: All four the kit has (R5). (owner, 2026-12-31)
- Q: The kit returns every requirement for a phase PLAN.md doesn't have. How should this be handled? A: As a kit request, without waiting for it; the kit's answer is passed on (Scope, Out). (owner, 2026-12-31)

## Changelog

- 2026-12-31 Created.
- 2026-12-31 Clarified: project folder, neutral next steps, coverage filters, and unknown phases. Added FR-STAT-03 to docs/requirements.md.
- 2026-12-31 Approved (by JoDi27, by running /jsdd:plan).
- 2026-12-31 Clarified while planning (found by sdd-reviewer): R7 and AC-8 say the project is the one the kit finds from the folder, so a subfolder of a git repository gives the repository's project; R3 and AC-4 cover the text of blocked specs and keep text a person wrote.
- 2026-12-31 Planned: plan.md and tasks.md (6 tasks); reviewed by sdd-reviewer, findings applied.
- 2026-12-31 Implementing (plan approved by JoDi27, by running /jsdd:implement).
- 2026-12-31 Verification round 1 found gaps; fixes approved (by JoDi27), see verify-report.md.
- 2026-12-31 Planned the gap from round 1 as amendment A1 (task T7).
- 2026-12-31 Implementing amendment A1 (reviewed by sdd-reviewer, findings applied).
- 2026-12-31 Done: verification round 2 converged; FR-STAT-01 to 03 merged into docs/capabilities/stat.md.
