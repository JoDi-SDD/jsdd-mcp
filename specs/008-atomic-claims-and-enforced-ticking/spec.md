---
id: 008
title: "Atomic claims and enforced ticking"
type: feature
status: in-progress
phase: 1
depends_on: ["007"]
refs: ["PLAN.md Phase 1: Atomic claims and enforced ticking", "FR-WORK-01", "FR-WORK-02", "FR-WORK-03", "FR-WORK-07", "NFR-STATE-01"]
updated: 2026-12-31
---

# 008 · Atomic claims and enforced ticking

## Problem

An agent in an MCP client can read the kit's skills (spec 006) and see where the project stands (spec 007), but it can't take a task or finish one through the server. An agent without a shell can't do either at all, and one with a shell is only asked, not made, to follow the rules.

This is the idea Milestone 1 has to prove: enforcement sits in the server. A task belongs to one session at a time, and its box is ticked only because its check passed, never because the agent says so.

`bin/jsdd` already holds these rules, so the server returns its verdict and adds no rule of its own about claims or checks (P1).

This spec delivers the PLAN.md Phase 1 item "Atomic claims and enforced ticking". It covers FR-WORK-01 to FR-WORK-03, FR-WORK-07 and NFR-STATE-01.

## Scope

**In:**

- `claim_task`: claim a named task of a spec, or the next one that can start.
- `tick_task`: run a task's check and tick the task only when it passes.
- `release_claim`: give up a task claim this session holds.
- A time limit for checks, 10 minutes unless the launch configuration sets another.
- Refusals an agent can act on, which never tell it how to get around the rule.
- The Inspector gate calls the three tools on both protocol eras.

**Out:**

- Claiming or releasing a whole spec: BACKLOG.md "Next", with the spec and plan tools (FR-SPEC).
- Taking over another session's claim, and leases: BACKLOG.md "Next" (FR-WORK-04, FR-WORK-05). Until then, a person frees a claim whose session is gone.
- Releasing claims when the client disconnects (FR-WORK-06): BACKLOG.md "Next".
- Ticking a manual check through the server, with or without a note (DEC-10).
- Ticking the acceptance criteria of a baseline spec: it needs a claim on the whole spec, so it goes with whole-spec claims in BACKLOG.md "Next".
- Real-client checks with Codex: PLAN.md "Milestone 1 client checks".

## User scenarios

### S1 · Agent does a task

A developer asks their agent to continue a spec, so that its next task gets done.

1. The agent calls `claim_task` for the spec's next task, and learns which task it got.
2. It does the work and calls `tick_task`.
3. The check passes, and the task is ticked.

### S2 · The check fails

1. The agent calls `tick_task` on a task whose check fails.
2. It gets the end of the check's output and its exit code. The box stays empty and the claim stays with the agent.
3. It fixes the code and calls `tick_task` again.

### S3 · Two sessions want the same task

Two developers' agents work on one spec, one through the server and one with `bin/jsdd`.

1. Both claim the same task at the same moment.
2. One gets it. The other is told who holds it and since when, and claims another task.

### S4 · Only a person can check the task

1. The agent calls `tick_task` on a task with a manual check.
2. It is told that a person must check and tick this task, and it asks the developer.

### S5 · Agent claimed the wrong task

1. The agent calls `release_claim` for a task it holds.
2. Other sessions can claim the task again.

## Requirements

- **R1** (FR-WORK-01) When a client calls `claim_task` with a spec and a task, the server shall have the bundled `bin/jsdd` claim that task for the server's own session, and return its verdict.
- **R2** (FR-WORK-01) When a client calls `claim_task` with a spec and no task, the server shall have the bundled `bin/jsdd` claim the next task that can start, and return which task it is.
- **R3** (FR-WORK-01) When several sessions claim the same task at the same time, exactly one shall get it, and each of the others shall be told which session holds it and since when.
- **R4** (FR-WORK-01) When a client claims a task its own session already holds, the server shall say that the claim was already there, so that it can't be mistaken for a new one.
- **R5** (FR-WORK-02) A claim or release made through the server shall be visible at once to `bin/jsdd` used directly in the same project, and the reverse, in the claim mode the project is set to.
- **R6** (FR-WORK-03) When a client calls `tick_task` with a spec and a task, the server shall have the bundled `bin/jsdd` run the task's check, and the task shall be ticked only when `bin/jsdd` reports that the check passed.
- **R7** (FR-WORK-03) If the check fails, then the task shall stay unticked and claimed, and the tool shall return the check's exit code and output as the kit gives them: the end of the output, its full size, and whether it was cut.
- **R8** (FR-WORK-03) If the task has a manual check, or no check command, then `tick_task` shall refuse, say that a person must check and tick the task, and give no command that ticks it. The tool shall offer no way to tick without a passing check.
- **R9** (FR-WORK-03) If a check runs longer than the time limit, or the client cancels the call, then the server shall stop the check and everything it started, and the task shall stay unticked and claimed. After a timeout, the error shall name the limit and the setting that changes it.
- **R10** (FR-WORK-03) The time limit shall be 10 minutes, unless the server's launch configuration sets another. If the configured value isn't a positive number, then the server shall still start, and `tick_task` shall refuse, naming the setting, without running the check.
- **R11** (FR-WORK-03) While a check runs, the server shall keep answering other requests.
- **R12** (FR-WORK-07) When a client calls `release_claim` with a spec and a task, the server shall have the bundled `bin/jsdd` release the claim if the server's own session holds it. If another session holds it, then the claim shall stay, and the tool shall say who holds it. The tool shall offer no way to force a release.
- **R13** (NFR-STATE-01) If the server process is killed at any point, then every claim it had made shall still be there, no task shall be ticked without its check having passed, and other sessions shall still be able to claim the tasks it didn't hold.
- **R14** (FR-WORK-01, FR-WORK-03, FR-WORK-07) If a call is refused or its check fails, then the tool shall return an error with the reason and the kit's data for it, where the kit gives any. No text the kit wrote shall reach the client with a client's slash command, or with a way to force a release, to tick without a passing check, or to accept a check that changed after the plan was approved. The check's own output is returned as it is.
- **R15** (FR-WORK-01, FR-WORK-03, FR-WORK-07) If a spec or task has a form the kit doesn't accept as a spec ID or a task ID, then the server shall refuse the call with an error naming the argument, without running `bin/jsdd`.
- **R16** (FR-WORK-01, FR-WORK-03, FR-WORK-07) If the project folder is missing or has no kit project, or `bin/jsdd` fails, doesn't answer in time, or gives an answer that can't be read, then the tool shall return an error saying so, and the server shall keep answering later requests.
- **R17** (FR-WORK-01, FR-WORK-03, FR-WORK-07) The server shall declare the three tools to clients as changing the project, and `tick_task` as running the project's own commands. It shall return each successful result as structured data and as text holding the same data.
- **R18** When a pull request is opened or updated, CI shall call the three tools through MCP Inspector on the `legacy` and `modern` eras, and fail when a result isn't the expected one.

## Acceptance criteria

- **AC-1** (R1) Given a planned spec whose first task is free, when a client calls `claim_task` for it, then the result says it was claimed, and `bin/jsdd` lists the claim under the server's session.
- **AC-2** (R1, R14) Given a task that waits on another, a task that is already ticked, a task that doesn't exist, and a spec that doesn't exist, when a client claims each, then each call returns an error with the kit's reason, and no claim is made.
- **AC-3** (R2) Given a spec whose first task is ticked, when a client calls `claim_task` without a task, then it gets the second task; and when every task is ticked, then it gets an error saying so that contains no slash command.
- **AC-4** (R3) Given two servers and one direct use of `bin/jsdd` on the same project, when all three claim the same free task at the same time, repeated 20 times on fresh tasks, then each time exactly one gets it, and the others are told the holder and the time of the claim.
- **AC-5** (R4) Given a task the session holds, when it claims the task again, then the result says the claim was already its own, and there is still one claim.
- **AC-6** (R5) Given a project in local mode and one in remote mode, when a task is claimed and then released through the server, then `bin/jsdd` run directly shows each change; and when the same is done with `bin/jsdd`, then `get_status` and `claim_task` show it.
- **AC-7** (R6) Given a claimed task whose check passes, when a client calls `tick_task`, then the task's box is ticked, its claim is marked done, and the result says so.
- **AC-8** (R6, R14) Given a task that isn't claimed, one another session holds, one that is already ticked, and one whose check changed after the plan was approved, when a client calls `tick_task` on each, then each call returns an error with the reason, the check doesn't run, and no box changes. The error for the changed check has no command that accepts it.
- **AC-9** (R7) Given a claimed task whose check prints to both outputs and exits with 3, when a client calls `tick_task`, then the call returns an error with exit code 3 and both outputs, the box stays empty, and the claim stays. With a check that prints more than the kit returns, the result has the end of the output, its full size, and says it was cut.
- **AC-10** (R8) Given a claimed task with a manual check, and one with no check, when a client calls `tick_task`, then the error says a person must check and tick it and contains no command that would; the box stays empty; and the tool accepts no input for a note.
- **AC-11** (R9) Given a time limit of 1 second and a check that starts a second process and would pass after 5 seconds, when a client calls `tick_task`, then it gets an error naming the limit and the setting; and 10 seconds later both processes are gone, the box is empty, and the claim stays. The same holds when the client cancels the call after 1 second.
- **AC-12** (R10) Given no setting, then the limit is 10 minutes; given a setting of 2 minutes, then it is 2 minutes; and given `abc`, `0`, and `-1`, then the server starts, and `tick_task` returns an error naming the setting without running the check.
- **AC-13** (R11) Given a check that runs for 5 seconds, when a client calls `get_status` during it, then it gets the answer before the check ends.
- **AC-14** (R12) Given a task the session holds, when it calls `release_claim`, then another session can claim the task; given a task another session holds, then the call returns an error naming the holder with no way to force it, and the claim stays; and given a task nobody holds, then the result says there was no claim.
- **AC-15** (R13) Given a server that holds a claim, when it is killed while idle, during a claim, and during a check, then after each kill the claims it had made are still listed, a ticked box exists only where the check passed, and another session can claim a task the killed server didn't hold.
- **AC-16** (R15) Given the spec `--force`, the spec `abc`, and the task `next; ls`, when a client calls each of the three tools with them, then it gets an error naming the argument, and `bin/jsdd` is not run.
- **AC-17** (R16) Given a folder without `specs/`, a project folder that doesn't exist, and a kit whose `bin/jsdd` prints something unreadable or never answers, when a client calls each of the three tools, then it gets an error saying what went wrong, and a following request is answered.
- **AC-18** (R17) Given the tool list, then none of the three tools is marked read-only, and the description of `tick_task` says it runs the task's check command; and given any successful result, then its text parses to the same data as its structured form.
- **AC-19** (R18) Given CI on a pull request, when the Inspector gate runs, then on both eras it claims a task, gets the failing check's output, ticks a task whose check passes, and releases a claim, and the job fails when any result differs.

## Capability changes

| Row | Change | Requirements |
| --- | --- | --- |
| FR-WORK-01 | adds | R1, R2, R3, R4, R14, R15, R16, R17 |
| FR-WORK-02 | adds | R5 |
| FR-WORK-03 | adds | R6, R7, R8, R9, R10, R11, R14, R15, R16, R17 |
| FR-WORK-07 | adds | R12, R14, R15, R16, R17 |
| NFR-STATE-01 | adds | R13 |

## Open questions

- Q: What can `claim_task` claim? A: A named task or the next one that can start; whole specs wait for the spec and plan tools (R1, R2). (owner, 2026-12-31)
- Q: Can an agent release its own claim in this spec? A: Yes, its own claims only; takeover stays after the MVP (R12, FR-WORK-07). (owner, 2026-12-31)
- Q: How long may a check run? A: 10 minutes by default, configurable in the launch configuration (R9, R10). (owner, 2026-12-31)
- Q: What does `tick_task` return for a manual check? A: That a person is needed, without the command that would tick it (R8). (owner, 2026-12-31)

## Changelog

- 2026-12-31 Created.
- 2026-12-31 Clarified: claim scope, releasing own claims, check time limit, and manual checks. Split FR-WORK-07 from FR-WORK-05 in docs/requirements.md.
- 2026-12-31 Approved (by JoDi27, by running /jsdd:plan).
- 2026-12-31 Clarified while planning: R15 and AC-16 name the argument, not the value, and refuse only forms the kit refuses (it reads `8` as `008`).
- 2026-12-31 Clarified while planning (found by sdd-reviewer): R14 and AC-8 also cover a check that changed after the plan was approved, whose refusal names the command that accepts it.
- 2026-12-31 Planned: plan.md and tasks.md (10 tasks); reviewed by sdd-reviewer, findings applied.
- 2026-12-31 Implementing (plan approved by JoDi27, by running /jsdd:implement).
- 2026-12-31 Verification round 1 found gaps; fixes approved (by JoDi27), see verify-report.md.
- 2026-12-31 Planned the gaps from round 1 as amendment A1 (tasks T11 to T14); reviewed by sdd-reviewer, findings applied.
- 2026-12-31 Implementing amendment A1 (approved by JoDi27, by running /jsdd:implement).
