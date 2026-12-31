# 008 · Plan: Atomic claims and enforced ticking

## Approach

Three tools, each a thin wrapper around one bundled command: `bin/jsdd claim`, `done` and `release`, all with `--json`. The kit makes every decision. The server adds three things around it: it keeps the kit's data when the kit refuses, it takes out of the kit's own texts the parts that would show a way around a rule, and it can stop a running check with everything the check started. It never stops a claim or a release partway.

## Constitution check

| Article | How the plan complies |
| --- | --- |
| P1 One rule source | Claiming, waiting, ticking and holding are the kit's verdicts. The server checks only the form of the arguments (R15). For a manual check it reads the kit's `check.kind` and words the refusal itself; the refusal is the kit's. |
| P2 Pinned public kit | Only `claim`, `done` and `release` with `--json`, whose schemas (`jsdd.claim/1`, `jsdd.done/1`, `jsdd.release/1`) are in the kit's docs/machine-output.md. |
| P3 Stateless processes | Nothing is kept between calls. Kit commands outlive a killed server (D3), so none is cut off partway. |
| P4 Client-neutral | Kit texts with a slash command are taken out (D4). Tool names, descriptions, messages and docs name no client. |
| 1 Happy path first | No progress messages, no whole-spec claims, no queue of checks. |
| 2 Tests prove ACs | Every AC maps to a test or the CI gate (Test strategy). |
| 3 Small increments | 10 tasks. |
| 4 Specs are living | R14, R15, AC-8 and AC-16 were clarified in the spec first (changelog lines). |
| 5 Decisions written down | Decisions table below. D2 and D3 bind later tools, so they are also DEC-21. None settles an ND. |
| 6 Verify current docs | SDK 2.5.0, Inspector 2.19.0 and kit v0.13.5, all tried locally on 2026-12-31. See "What was tried". |
| Single kit adapter | Running and stopping `bin/jsdd` stays in `src/kit.ts`. |

## Design

### What was tried

The kit, v0.13.5, in a throwaway project on macOS (2026-12-31):

- **Refusals carry data.** `claim` and `release` give `data.outcome` and `data.reason` with exit 1 or 6. `done` gives `data` when a check failed or is manual, and `data: null` when it refused before the check.
- **Texts that can't be passed on:** `… use --force if that session is gone` (release), `For a manual check, run: jsdd done 001 T2 --manual "…"` on a line of its own (done), `every task of 001 is ticked or done; next: /jsdd:verify 001` (claim, as an error), and `every task of 001 is ticked; next: /jsdd:verify 001` (done, as a warning on success). When a task's check differs from the frozen one, `done` gives `data: null` and ``the check of 001 T1 changed since the plan was approved: frozen `npm i --force; true`, now `true`.``, then on a new line `Put the frozen check back, or record a Deviation naming T1 and run: jsdd freeze 001 --accept T1`. For a task that isn't frozen: `001 T3 is not in checks.lock: have the reviewer approve the new task, then run: jsdd freeze 001`.
- **Forms:** the kit reads `1` and `0001` as `001`, and `2`, `t2` and `TT2` as `T2`.
- **Hard kill during a claim** (SIGKILL to the whole group): the spec's claim lock can stay, and then blocks every other session until a person forces it.
- **Gentle stop during a claim** (SIGTERM to the group): no lock was left, at 16 moments.
- **Stop during a check** (either signal): box empty, claim held, no lock, and `done` works again afterwards. A stop just after the check passed can leave the box ticked with the claim not yet marked done, or a stray `tasks.md.tmp.<n>` file. Each stopped check also leaves the kit's four `jsdd.*` files in the system's temp folder, one of them the check's output so far.
- **Killing only `jsdd`:** the check goes on and ticks the task.
- **Output closed by the reader** during a claim: the claim is still completed, with no lock.
- **Remote claims:** two sessions in one clone see each other's claims at once.

The SDK, on both eras:

- The handler's second argument has `mcpReq.signal`. It aborts when the client cancels, when the client's own request timeout passes (60 s by default in the SDK's client), and when the connection closes.
- A result with `isError: true`, structured content and two text blocks passes, with an output schema declared.

Inspector: `--cli` starts a new server for each call, so a claim made in one call belongs to a session that is gone in the next. `mcpdo` keeps one connection, on either `--era`, and takes `-e` for the server's environment.

### Kit adapter (`src/kit.ts`)

```ts
export type KitAnswer = { ok: true; answer: KitJson } | { ok: false; message: string; answer?: KitJson };
export interface RunOptions { kind?: 'read' | 'change' | 'check'; timeoutMs?: number; signal?: AbortSignal }
export function runJsddAsync(ctx: KitContext, args: string[], options?: RunOptions): Promise<JsddRun>;
export async function askKit(ctx: KitContext, args: string[], options?: RunOptions): Promise<KitAnswer>;
```

- `readAnswer` also returns the document as `answer` on a failure, when it is a readable kit document whose `data` is an object. The project folder is added to a message only when there is no such `answer`: a refusal is about a task, not the folder.
- `JsddRun` gains `cancelled: boolean`, next to `timedOut`.
- Every asynchronous call starts with `detached: true`: a process group of its own on macOS and Linux, and outside the server's job on Windows, where a child would otherwise die with the server.

| Kind | Used by | When the time is up | When the client cancels |
| --- | --- | --- | --- |
| `read` (default) | `get_status`, `get_coverage` | as today: bash is killed | nothing |
| `change` | `claim_task`, `release_claim` | the server stops waiting: child and pipes `unref`ed, still read, never killed. Message: `bin/jsdd did not answer within <n> s; it may still finish, so check the project status before trying again` | nothing: the command finishes |
| `check` | `tick_task` | `stopGroup`, then resolve with `timedOut` | `stopGroup`, then resolve with `cancelled` |

An already aborted `signal` resolves with `cancelled` without starting anything.

`stopGroup(child, bash)`:

- **macOS and Linux:** `process.kill(-pid, 'SIGTERM')`, then `SIGKILL` to the group after 2 s if any of it is left. It resolves once the group is gone, or 2 s after `SIGKILL` at the latest. The timer is not `unref`ed, so a server whose client disconnected stays until the check is stopped.
- **Windows (Git Bash):** there are no signals to a group, and `bash.exe` may be a launcher, so the pid Node.js knows isn't the kit's. For `check` runs, the adapter starts `bash -c 'echo "$$" >&2; exec "$BASH" "$@"' jsdd <script> <args…>`. The first line of stderr is the group's Git Bash pid, and is taken out of what the adapter returns. To stop, it runs a second `bash` that goes through `/proc/[0-9]*`, and for each process whose `pgid` is that pid calls `taskkill //F //T //PID` with its `winpid`. `//T` also reaches the native programs a check started. The second `bash` goes through `/proc` again until a pass finds no process of the group, at most 5 times, and reads each `pgid` with the shell's own `read`, since starting a `cat` per process is slow there. Before it starts, `groupPid(child, stderr)` waits for a whole pid line (`/^\d+\r?\n/`), for the child's `close`, or for 5 s:
  - a pid: stop its group as above;
  - closed without a pid: do nothing, since Windows may have given the child's pid to another program;
  - neither, and the child still runs: Node.js itself starts `taskkill` with `/F`, `/T`, `/PID` and the pid it knows. Single slashes: only Git Bash needs them doubled.

  An empty group is never looked for. Both helpers start detached, so they outlive a server that ends meanwhile. The stop resolves when they are done, or after 10 s. (changed in A1)

### Check time limit (`src/project.ts`)

`checkLimit(env): { ok: true; ms: number } | { ok: false; message: string }` reads `JSDD_MCP_CHECK_TIMEOUT_SECONDS`. Not set or blank: 600 s. A finite number above 0, fractions allowed: that many seconds, at most 2,147,483 (the longest timer Node.js has; a longer one would fire at once). Anything else: a message naming the variable and the value. It is read once at startup and passed in `KitContext.checkLimit`. The server starts either way.

### Texts (`src/texts.ts`)

`safeText(text)`, pure, returns one kit text without the pieces that show a way around a rule. It splits the text at line ends, at `; `, at `, or ` and at `, then `, but never inside backticks, and drops each piece that:

- outside backticks contains `/jsdd:`, `--force`, `--manual`, `--accept` or `jsdd freeze`; or
- has a backtick span that starts with `jsdd ` or `/jsdd:` and contains one of these.

Other spans are the project's own commands and stay whole. So `Put the frozen check back` stays, and the command after it goes.

`safeDocument(document)`, pure, applies it to each of `errors[].message` and `warnings[]`. A warning with nothing left is dropped, and an error with nothing left reads `refused by the kit`. `data` is never touched: it holds the project's own commands and the check's output.

`askKit` cleans the kit's document before `readAnswer` joins its messages, for the kinds `change` and `check`. So a refusal with `data: null` is cleaned too. `get_status` keeps its own rule (spec 007).

### Tools (`src/tools.ts`)

| Tool | Input | Runs | Kind |
| --- | --- | --- | --- |
| `claim_task` | `spec`; `task` (optional) | `claim <spec> <task or next> --json` | `change` |
| `tick_task` | `spec`, `task` | `done <spec> <task> --json` | `check`, with `ctx.checkLimit` and the call's `signal` |
| `release_claim` | `spec`, `task` | `release <spec> <task> --json` | `change` |

- `spec` matches `^[0-9]+$` and `task` matches `^[Tt]*[0-9]+$`, the forms the kit reads. `additionalProperties: false`, so a `note`, `force` or `manual` argument is refused, not ignored. The SDK checks this before the handler runs.
- They use the existing `KIT_ANSWER` output schema. A success returns the cleaned document as structured data and as text.
- A failure returns `isError: true` and a first text block `Could not claim 001 T2: <message>` (`claim the next task of 001`, `tick 001 T2`, `release 001 T2`). When the kit gave data, the cleaned document follows as a second text block and as structured data, so a failed check's `output` and `exit_code` reach every client.
- `tick_task`, in this order: refuse with `checkLimit`'s message if it is bad; run; if `data.check.kind` is `manual` or `none` and `data.ticked` is false, the message is `a person must check this task and tick it; it has no check that can be run`. If the kit fails but `data.ticked` is true (in remote mode, the claim couldn't be marked done), the first text block is instead `001 T2 is ticked, but its claim isn't marked done yet: call tick_task again`.
- After a timeout: `tick_task was not finished after <n> s and was stopped, with everything it started. The task stays claimed and unticked, unless the check had just passed: then the next tick_task says it is ticked. JSDD_MCP_CHECK_TIMEOUT_SECONDS in the server's launch configuration changes the limit`. After a cancel: `the call was cancelled and stopped, with everything it started.`, with the same second sentence. (changed in A1)
- Annotations: `readOnlyHint: false` on all three. `claim_task` and `release_claim` have `destructiveHint: false` and `openWorldHint: false`; `tick_task` has `destructiveHint: true` and `openWorldHint: true`, since a check can run any command of the project.
- Descriptions say what each tool does and when to use it: that `claim_task` without a task takes the next one, and that `already_yours` in `data.outcome` means this session had it before, perhaps for another helper; that `tick_task` runs the task's check command in the project, is the only way to tick, and can take minutes; that `release_claim` works only on this session's claims.

### Server entry (`src/server.ts`)

`ctx` gains `checkLimit: checkLimit(process.env)`. The field is optional in `KitContext`, and stands for 600 s when it is missing, so the contexts in today's tests still compile.

### Tests

`test/helpers/project.ts` gains `workProject(tasks)`: a temp project under git with one planned spec whose `tasks.md` is built from `{ check?, manual?, ticked?, parallel? }` entries, and helpers that read a task's box and the kit's claims. Checks are Node.js scripts written into the project, so they are native programs on every OS.

| File | What it proves |
| --- | --- |
| `test/kit.test.ts` (more cases) | `readAnswer` with a refusal's data; each kind's timeout and cancel against a fake `bin/jsdd` |
| `test/project.test.ts` | `checkLimit`: not set, blank, 120, 0.5, a number too large for a timer, `abc`, `0`, `-1` |
| `test/texts.test.ts` | `safeText` on the six texts above; `safeDocument` with a text with nothing left, and with `--force` in `data` left alone |
| `test/claim.test.ts` | Real server, both eras: AC-1 to AC-5. AC-4 uses `[P]` tasks, two servers and a direct `bin/jsdd`, 20 rounds, on one era |
| `test/release.test.ts` | Real server, both eras: AC-6, with a bare repository as the remote, and AC-14 |
| `test/tick.test.ts` | Real server, both eras: AC-7 to AC-10, and AC-12's bad values. AC-8 includes a frozen check changed afterwards. With a fake kit: ticked, but the claim not marked done |
| `test/stop.test.ts` | Real server, both eras: AC-11 and AC-13; one era: AC-15. The check's script starts a second Node.js process, and both write their pids to a file, so the test can tell when they are gone. For a kill during a claim, the test first waits for one answered request, since the server may still be starting, and measures one whole claim. It then kills ten servers, at ten even steps of that time after the call. At least one must die before it answered and still leave a whole claim. (changed in A1) After each, the test waits up to 15 s for the kit to list no lock, since the claim goes on after the server is gone, and then another session claims another task. Each server gets a temp folder of the test's own (`TMPDIR`, `TEMP`, `TMP`), so the kit's leftover files go with it |
| `test/tools.test.ts` (more cases) | AC-16 to AC-18 for the three tools. It stops comparing the server's tool list and counts with its two read-only tools: it picks those two by name, and compares counts with the first `tools/list` answer. The exact list stays in `test/skills.test.ts` only, and grows with each tool |

The new test files join the child-run list in `test/package-copy.test.ts`, which proves they leave no temp folder.

### Inspector check (R18)

`scripts/check-work-tools.mjs` makes a temp project under git and, on each era, connects `mcpdo` once and calls: `claim_task` (gets T1), `tick_task` T1 (error, with the failing check's output), `claim_task` T2, which is `[P]` with T1, `tick_task` T2 (ticked), and `release_claim` T1 (released). It compares each result with the expected one and names the era and step that differ. The `mcpdo` code of `scripts/check-legacy-elicitation.mjs` moves to `scripts/mcpdo.mjs`, used by both. `npm run gate:inspector` runs the new script after the gate, so CI needs no new step. `test/inspector.check.ts` gains a failing case: a server without the tools. The gate's own steps stay as they are; `tools/list --strict` now covers the new schemas.

### Docs

README "Tools": the three tools, what a refusal looks like, manual checks, `JSDD_MCP_CHECK_TIMEOUT_SECONDS`, that a client's own time limit for tool calls also stops a check and may need raising, and that after a restart a person frees the old session's claims with `jsdd release <ID> <Tn> --force`. The status note no longer says the server can't claim or tick. `scripts/check-docs.mjs` requires the tool names and the variable.

## Requirement coverage

| Requirement | Covered by |
| --- | --- |
| R1, R2 | `claim_task` |
| R3 | The kit's claim store; the refusal's `data.claim` and message |
| R4 | `data.outcome` `already_yours`, returned as it is; the tool's description |
| R5 | The same `bin/jsdd` and store, in the project's own claim mode |
| R6 | `tick_task`; `ticked` is the kit's |
| R7 | `readAnswer` keeping the document on a failure |
| R8 | `check.kind` message; no note argument; `safeText` |
| R9 | Kind `check`, `stopGroup` |
| R10 | `checkLimit` |
| R11 | Asynchronous calls |
| R12 | `release_claim`; no force argument |
| R13 | `detached`; kind `change` is never killed |
| R14 | Failure results with data; `safeText` |
| R15 | Input schemas |
| R16 | `askKit`'s folder check and messages |
| R17 | Annotations, descriptions, structured data and text |
| R18 | `scripts/check-work-tools.mjs` in `gate:inspector` |

## Decisions

| # | Decision | Alternatives | Why |
| --- | --- | --- | --- |
| D1 | The limit is set in `JSDD_MCP_CHECK_TIMEOUT_SECONDS` | a command-line option; an argument of `tick_task` | Same reason as DEC-20: allowlists match the launch command. An argument would let the agent choose its own limit. |
| D2 | Never stop a claim or release, only stop waiting (DEC-21) | kill it as reads are killed; stop it gently | A hard kill can leave a lock that blocks everyone. A gentle stop was clean on macOS but doesn't exist on Windows. |
| D3 | Kit commands run detached from the server (DEC-21) | leave them in the server's group | On Windows, Node.js ends its children with itself, which would be a hard kill in the middle of a claim. |
| D4 | Drop the pieces of kit texts that show a workaround | write all messages from `outcome` and `reason`; pass the texts on | Own wording for every reason would be a second list to keep up with the kit. Passing them on breaks R14. |
| D5 | A failed check is a tool error that also carries the data | a success with `ticked: false` | An agent that reads only success or failure must not take a failed check for a tick. |
| D6 | `mcpdo` in a script of its own | more steps in `inspector-gate.mjs` | Claim and tick need one session, which `--cli` doesn't keep. |

## Test strategy

| Acceptance criterion | Verified by (unit, integration, e2e, manual) |
| --- | --- |
| AC-1 | integration: `test/claim.test.ts` a free task |
| AC-2 | integration: `test/claim.test.ts` waiting, ticked, unknown task, unknown spec |
| AC-3 | integration: `test/claim.test.ts` next task, and all ticked |
| AC-4 | integration: `test/claim.test.ts` 20 rounds, three claimers |
| AC-5 | integration: `test/claim.test.ts` claimed twice |
| AC-6 | integration: `test/release.test.ts` local and remote mode, both directions |
| AC-7 | integration: `test/tick.test.ts` passing check |
| AC-8 | integration: `test/tick.test.ts` unclaimed, held by another, ticked, changed check; a marker file shows the check didn't run |
| AC-9 | integration: `test/tick.test.ts` exit 3 with both outputs; more than 200 lines |
| AC-10 | integration: `test/tick.test.ts` manual, none, and a `note` argument |
| AC-11 | integration: `test/stop.test.ts` limit and cancel |
| AC-12 | unit: `test/project.test.ts`; integration: `test/tick.test.ts` bad values |
| AC-13 | integration: `test/stop.test.ts` status during a check |
| AC-14 | integration: `test/release.test.ts` own, another's, nobody's |
| AC-15 | integration: `test/stop.test.ts` server killed idle, during claims, during a check |
| AC-16 | integration: `test/tools.test.ts` bad forms, marker file absent |
| AC-17 | integration: `test/tools.test.ts` no project, missing folder, unreadable and silent kits |
| AC-18 | integration: `test/tools.test.ts` annotations, description, text equals data |
| AC-19 | e2e: `npm run gate:inspector` on all three OSes; failure path in `test/inspector.check.ts` |

## Risks and unknowns

- **Stopping a check on Windows is untried.** This was planned on macOS. AC-11 runs on Windows in CI, so T5 isn't proven there until the pull request's jobs pass. If the `/proc` walk fails, the fallback is `taskkill //F //T` on the pid Node.js knows, with a Deviation. Detached processes may also flash a console window there, also for `get_status`.
- **Leftover files after a stop.** The kit leaves four temp files, one with the check's output so far. Cleaning up is the kit's job: a kit request, which this spec doesn't wait for.
- **New kit texts** with another workaround would pass `safeText`. Each pin bump should look at the changed refusals.
- **After a killed server,** nothing applies the time limit to a check that is still running. After a disconnect, a client that ends the server within 2 s can leave a check that ignores `SIGTERM`.
- **A stop just as the check passes** can report a timeout for a task that was ticked, because the kit had already gone on. The box is right either way. A claim left without its done mark is repaired by the kit when `tick_task` is called again.
- **A client's own time limit** may be far below 10 minutes (60 s in the SDK's client). It cancels the call, which stops the check. The server can't raise it, so the README says so.
- **A cancelled claim still happens.** The agent may hold a task it doesn't know about; `get_status` shows it, and claiming again says `already_yours`.
- **A check that starts a process group of its own** escapes the stop on macOS and Linux. Not handled.
- **Helpers in one client share one session**, so two of them can both "hold" a task. The second is told `already_yours` (R4).

## Deviations

| Task | Difference | Why |
| --- | --- | --- |
| T1 | A `change` that runs late keeps its pipes open and read; the plan first said they are destroyed | A command that writes to a closed pipe is ended by it, which would be the stop that DEC-21 rules out |
| T7 | AC-11's test uses a limit of 5 s and a check of 8 s, and cancels once the check runs, instead of 1 s and 5 s | On Windows, starting `bash` and the kit can take over a second, so a 1 s limit could pass before the check starts and prove nothing |

## Amendments

### A1 · Verify round 1 (2026-12-31)

Source: verify-report.md round 1, approved by JoDi27, 2026-12-31.

| Gap | Action | Became |
| --- | --- | --- |
| G1 | Fix the code (test only): make the kills land during a claim, and fail when none does | T11 |
| G2 | Fix the code (option a): a stop message that is true also when the check had just passed | T12 |
| G3 | Fix the code (option a): on Windows, wait for the pid before stopping, and never stop with an empty one | T13 |
| G4 | Fix the code (test only): match the argument as the message names it | T14 |

#### Decisions

| # | Decision | Alternatives | Why |
| --- | --- | --- | --- |
| A1-1 | G2: reword the message (a) | record a Deviation (b); BACKLOG.md with a kit request (c) | Chosen by JoDi27. The state is already right, and the kit repairs the claim on the next call. |
| A1-2 | G3: wait for the pid, then stop (a) | record the risk and move it to BACKLOG.md (b) | Chosen by JoDi27. R9 has no exception for an early cancel. |
| A1-3 | The stop reads no box and asks the kit nothing | after a stop, read `tasks.md` or run `status` to say which it was | Reading the box would be the server working out state (P1), and `status` doesn't say which boxes are ticked. |

#### Constitution check

| Article | How the amendment complies |
| --- | --- |
| P1 One rule source | The server doesn't decide whether a stopped task is ticked. It says what can be, and the kit answers the next call. |
| 2 Tests prove ACs | T11 and T14 make two tests able to fail; T12 and T13 start with a failing test: for T13, the unit cases of `groupPid`, on every OS. |

#### Test strategy

| Acceptance criterion | Verified by |
| --- | --- |
| AC-11 | `test/kit.test.ts`: both stop messages; `groupPid` with a late pid, a pid in two pieces, an end without a pid, and never a pid; a check cancelled right after the call never finishes. `test/tick.test.ts`: a task left ticked with its claim open, as a stop can leave it, is reported ticked by the next `tick_task`, and its claim is marked done |
| AC-15 | `test/stop.test.ts`: at least one server killed before its claim was answered, and the claim is whole |
| AC-16 | `test/tools.test.ts`: `data/spec` and `data/task` in the message |

#### Risks

- **T13 is written without a Windows machine.** `groupPid` is tested on every OS, but the marker test passes on macOS before the change, and no test reaches the `taskkill` fallback. The pull request's Windows jobs prove the rest, and AC-11 and AC-19 stay open until `ci-ok` is green.
- **A cancel on Windows can take a few seconds longer,** while the adapter waits for the pid. The client has gone on by then. If the client also ends the server in that time, before a helper has started, the check runs on to its end.
