# 007 · Plan: Status and coverage tools

## Approach

Two read-only tools, each a thin wrapper around one bundled command: `bin/jsdd status --json` and `bin/jsdd coverage --json`. The kit adapter (`src/kit.ts`) gains one asynchronous call that runs `bin/jsdd` in the project folder with the server's own session ID, and turns the outcome into either the kit's JSON answer or one error message. `src/tools.ts` registers the tools, checks the filters through their input schema, and returns the kit's answer as structured data and as text. The only thing the server changes is next-step text of the kit's that names a slash command, which it drops.

## Constitution check

| Article | How the plan complies |
| --- | --- |
| P1 One rule source | The board, coverage, scope and warnings are the kit's own. The server checks only the form of filter values (R6), never what they mean: an unknown ID or phase is the kit's to answer. |
| P2 Pinned public kit | Only `bin/jsdd status --json` and `coverage --json` of the bundled kit, whose schemas (`jsdd.status/1`, `jsdd.coverage/1`) are documented in the kit's docs/machine-output.md. |
| P3 Stateless processes | Every call runs the kit again; nothing is cached. The session ID lives in memory, and no later session needs it (DEC-10). |
| P4 Client-neutral | Next-step texts with a slash command are dropped (R3, D3). Tool names, descriptions and messages name no client. |
| 1 Happy path first | No caching, no paging, no per-call project, no process-tree kill (Risks). |
| 2 Tests prove ACs | Every AC maps to a test or the CI gate (Test strategy). |
| 3 Small increments | 6 tasks. |
| 4 Specs are living | Planning found two unclear requirements. R3 and R7, with AC-4 and AC-8, were clarified in the spec first (changelog line). |
| 5 Decisions written down | Decisions table below. D1 binds the later tools, so it is also DEC-20. None settles an ND. |
| 6 Verify current docs | SDK 2.5.0 (its shipped `.d.mts`) and Inspector 2.19.0, both tried locally on 2026-12-31; kit v0.13.5's docs/machine-output.md. See Design "What was tried". |
| Single kit adapter | `src/tools.ts` never spawns anything; it calls the adapter. |

## Design

### What was tried

A scratch server with both tools, called on a 2025-11-25 connection and on 2026-07-28 (2026-12-31):

- **Schemas:** `registerTool` takes plain JSON Schema through the SDK's own `fromJsonSchema`, so no schema library is added.
- **Bad arguments:** the SDK answers with `isError: true` and a text naming the argument, before the handler runs: `data/priority must be equal to one of the allowed values`, `data/phase must be integer`, `data/requirements/0 must match pattern …`.
- **Tool errors:** a result with `isError: true` and no structured content passes, also with an output schema declared.
- **Inspector:** `tools/list --strict` accepts both schemas. `tools/call` exits 0 on success and 5 when the tool returns an error, on both eras.

And the kit, v0.13.5:

- It finds the project from its working folder: the git root when there is one, else the folder itself. A `specs/` in a subfolder of a repository is not used.
- `SDD_ROOT`, `GIT_DIR` and `GIT_WORK_TREE` in the environment each make it report on another project, whatever the working folder is.
- Without `specs/` it exits 1 with `errors[0].message` `no specs/ folder in <folder>: run 'jsdd init' first`.
- `JSDD_SESSION_ID` decides whose claims are "by you". Without it, other variables in the environment do.
- A next-step text that runs a skill reads `review spec, then /jsdd:plan 007`, next to `action: {skill, spec}`. A claimed spec has `action: null` and a text such as `claimed by x since …`.
- A blocked entry has `reason` instead of `next`. After a declined verification it reads `verification declined; resume with /jsdd:plan 002`, next to an `action`. A parked entry's `reason` is what a person wrote, with `action: null`.

### Kit adapter (`src/kit.ts`)

```ts
export interface KitContext { bash: string; kit: string; project: string; sessionId: string; timeoutMs?: number }
export type KitAnswer = { ok: true; answer: KitJson } | { ok: false; message: string };
export function runJsddAsync(ctx: KitContext, args: string[]): Promise<JsddRun>;
export function readAnswer(run: JsddRun): KitAnswer;              // pure
export async function askKit(ctx: KitContext, args: string[]): Promise<KitAnswer>;
```

- `KitJson` is the kit's whole JSON document: `schema`, `jsdd`, `ok`, `exit`, `data`, `warnings`, `errors`.
- `runJsddAsync` uses `spawn` with `cwd: project`, stdin ignored, and the server's environment plus `JSDD_SESSION_ID: sessionId`, which overrides any value the server was started with (R2), and minus `SDD_ROOT`, `SDD_REQUIREMENTS`, `GIT_DIR`, `GIT_WORK_TREE`, `GIT_COMMON_DIR` and `GIT_CEILING_DIRECTORIES`, so only the project folder decides (R7, D6) (changed in A1). Names are compared without case, for Windows. Output is collected as bytes and decoded once at the end. The default timeout is 30 s, as at startup. When it passes, the adapter kills bash, destroys the pipes, and resolves with `timedOut: true` at once, without waiting for `close`: a child of bash may still hold the pipes.
- `askKit` first checks that `project` is a folder. If not: `the project folder <project> does not exist or is not a folder`. A spawn with a missing `cwd` would otherwise report bash as missing.
- `readAnswer` gives an answer only when the exit code is 0 and stdout is a JSON object with `ok: true` and an object `data`. Otherwise the message is, in order: `bin/jsdd did not answer within <n> s`; the document's `errors[].message`, joined; `bin/jsdd gave an answer that can't be read` or `bin/jsdd failed (exit <n>)`, with the last 20 lines of stderr, else of stdout.
- `askKit` ends every failure message with ` (project folder: <project>)` unless it already names the folder, so R8 holds for every error.
- `checkKit` also returns the `bash` it found, so tools use the same one. The startup check stays synchronous.

### Project folder (`src/project.ts`)

`projectFolder(env, cwd)`: `env.JSDD_MCP_PROJECT` resolved against `cwd` when it is set and not blank, else `cwd`. It is read once at startup and never checked there (R8: the server still starts).

### Tools (`src/tools.ts`)

`registerTools(server: McpServer, ctx: KitContext)` registers both tools. Each has `annotations: { readOnlyHint: true, openWorldHint: false }` and a description saying what it returns and when to use it.

| Tool | Input (all optional) | Runs |
| --- | --- | --- |
| `get_status` | none | `status --json` |
| `get_coverage` | `requirements`: array of strings matching `^N?FR(-[A-Z0-9]+(-[0-9]+[a-z]?)?)?$`; `phase`: integer, 0 or more; `priority`: `M`, `S`, `C` or `W`; `without_spec`: boolean | `coverage --json [--phase N] [--priority P] [--missing] [ID or group …]` |

- The description of `get_coverage` says how the kit combines filters: `phase` and `requirements` add up, while `priority` and `without_spec` narrow the list but not the summary.
- Unknown arguments of `get_coverage` are refused (`additionalProperties: false`), so a misspelled filter never returns the full list as if it had been applied.
- Both declare the same output schema: `schema` (string), `data` (object) and `warnings` (array of strings), all required, with other fields allowed. The `data` inside is described by the kit's schema name, and is not repeated here.
- A success returns `structuredContent: answer` and one text block, `JSON.stringify(answer)` (R11). A failure returns `isError: true` and one text block: `Could not get the project status: <message>` or `Could not get the requirement coverage: <message>`.
- `neutralNextSteps(answer)`, pure, copies the status answer and, in each list under `data.next`, deletes an entry's `next` when it contains `/jsdd:`, and its `reason` when it contains `/jsdd:` and the entry has an `action`. The `action` stays. A `reason` without an `action` is a person's text and stays too. Nothing else is touched.

### Server entry (`src/server.ts`)

After the startup checks: build one `KitContext` with `project` from `projectFolder(process.env, process.cwd())` and `sessionId` from `crypto.randomUUID()` (DEC-10), then call `registerTools(server, ctx)` next to `catalog.attach(server)`.

### Tests

`test/helpers/project.ts` makes a temp project under git, listed for `cleanup()`: `specs/` with a done, an in-progress, a ready-to-plan draft, a claimable draft, a parked spec whose reason mentions `/jsdd:specify`, a blocked spec with a declined verify report, and an invalid spec; `docs/requirements.md` with done, in-progress and uncovered rows in several priorities; and a `PLAN.md` whose Phase 1 names some of them. It also runs the bundled `bin/jsdd` there with a given session ID, for the expected answers and for claims.

| File | What it proves |
| --- | --- |
| `test/kit.test.ts` (more cases) | `readAnswer` on every outcome. `runJsddAsync` against a fake `bin/jsdd` that runs `cd /` and then `sleep 5` without `exec`, with a 500 ms timeout: it resolves in under 4 s with `timedOut`. The `cd /` keeps the leftover `sleep` from holding the temp folder, which would stop Windows from deleting it. |
| `test/status.test.ts` | Real server, both eras: AC-1 to AC-4. The expected board is the bundled kit's own, run with another session ID, with `neutralNextSteps`' effect written out by the test and not by calling it. |
| `test/coverage.test.ts` | Real server, both eras: AC-5 and AC-6. AC-7 on a package copy whose `bin/jsdd` answers `version` and otherwise writes a marker file: the file must not appear. |
| `test/tools.test.ts` | Both tools: AC-8 to AC-12. AC-8 includes a subfolder of a repository that has its own `specs/`, and decoy values of `SDD_ROOT`, `GIT_DIR` and `GIT_WORK_TREE`. AC-10's timeout case, with the same `cd /` script, registers the tools on an in-memory server with `timeoutMs: 500`; its other two cases use a package copy with a fake `bin/jsdd` that still answers `version`. |

`test/skills.test.ts` asserts today that the server has no tools (Deviation A1/G4 of spec 006). It changes to expect exactly `get_coverage` and `get_status`, which now does reach the server.

### Inspector gate (R12)

`scripts/inspector-gate.mjs` gains two steps per era after the skills check: `tools/call --tool-name get_status` and `tools/call --tool-name get_coverage`. The gate runs in the repository, which is itself a kit project. Pass and fail lines name the era, the method and the tool. `test/inspector.check.ts` gains a failing case: `fixtures/no-project-server.ts` changes to the system temp folder, then imports the built server through a computed URL (`await import(new URL('../dist/server.js', import.meta.url).href)`): a static import would run before the folder change, and a literal path would fail `npm run typecheck`, which runs before the build. So the gate passes `tools/list` and `skills/list` and must then fail on `tools/call get_status`.

### Docs

The README gains a "Tools" section: both tools, the filters, the project folder and `JSDD_MCP_PROJECT`. It says how the filters combine. The status note no longer says there are no tools, and the `gate:inspector` line names the tool calls. `scripts/check-docs.mjs` requires the two tool names and the variable, and rejects `it has no tools yet`.

## Requirement coverage

| Requirement | Covered by |
| --- | --- |
| R1 | `get_status`; `askKit` on every call |
| R2 | `JSDD_SESSION_ID` set in `runJsddAsync`, a new UUID per process |
| R3 | `neutralNextSteps` |
| R4 | `get_coverage` without arguments |
| R5 | `get_coverage`'s argument mapping; the whole kit answer is returned |
| R6 | `get_coverage`'s input schema, checked by the SDK before the handler |
| R7 | `projectFolder`; `cwd` and the cleaned environment in `runJsddAsync` |
| R8 | `askKit`'s folder check and message suffix; nothing checked at startup |
| R9 | `readAnswer`; the timeout in `runJsddAsync` |
| R10 | Only `status` and `coverage` without `--write` are run; `readOnlyHint` |
| R11 | `structuredContent` plus the same document as text |
| R12 | `scripts/inspector-gate.mjs` tool steps; `inspector` CI job |

## Decisions

| # | Decision | Alternatives | Why |
| --- | --- | --- | --- |
| D1 | The launch configuration names the project in an environment variable, `JSDD_MCP_PROJECT` (DEC-20) | a command-line option; MCP roots | Enterprise allowlists match the exact launch command (DEC-19), so an option would need an entry per project. Roots are up to the client and can change mid-session. |
| D2 | Return the kit's whole JSON document | only `data`; an own shape | `schema` tells a reader how to read `data`, and `warnings` carry the kit's "no requirements in scope". An own shape would be one more contract to keep. |
| D3 | Drop the kit's `next` or `reason` when it contains `/jsdd:` | drop it whenever `action` is set; rewrite the text; drop every such text | It matches R3: a text without a slash command is kept even when an action is there, and a person's reason for parking is never lost. Rewriting would put the kit's wording in the server. |
| D4 | JSON Schema through `fromJsonSchema` | zod as a direct dependency | Works on both eras as tried, and adds no dependency. |
| D5 | Asynchronous calls for tools, the synchronous one kept for startup | one synchronous call for both | A synchronous call would block every other request for up to 30 s. Startup has nothing else to answer. |
| D6 | Let the kit find the project from the folder, and remove the variables that override it | set `SDD_ROOT` to the configured folder, so a subfolder's own `specs/` works | `SDD_ROOT` isn't in the kit's documented interface (P2), and every other use of the kit in that repository would still see the root's project. |

## Test strategy

| Acceptance criterion | Verified by (unit, integration, e2e, manual) |
| --- | --- |
| AC-1 | integration: `test/status.test.ts` board equals the kit's |
| AC-2 | integration: `test/status.test.ts` status edited between two calls |
| AC-3 | integration: `test/status.test.ts` server started with the claimer's `JSDD_SESSION_ID` and `CLAUDE_CODE_SESSION_ID` |
| AC-4 | integration: `test/status.test.ts` next steps of a ready, a blocked, a claimed and a parked spec |
| AC-5 | integration: `test/coverage.test.ts` no filters |
| AC-6 | integration: `test/coverage.test.ts` each filter, all four, and an unknown ID |
| AC-7 | integration: `test/coverage.test.ts` three bad values, marker file absent |
| AC-8 | integration: `test/tools.test.ts` two projects, one with a space in its path; a subfolder; decoy variables |
| AC-9 | integration: `test/tools.test.ts` no `specs/`, and a missing folder; skills listed in both |
| AC-10 | integration: `test/tools.test.ts` failing, unreadable and silent kits, each followed by a request that is answered; unit: `test/kit.test.ts` |
| AC-11 | integration: `test/tools.test.ts` file hashes and claims before and after; `readOnlyHint` in the tool list |
| AC-12 | integration: `test/tools.test.ts` text parsed and compared, both tools |
| AC-13 | e2e: `npm run gate:inspector` in the `inspector` job on all three OSes; failure path in `test/inspector.check.ts` |

## Risks and unknowns

- **A kit that hangs** may leave a child of bash running after the timeout, because only bash is killed. The tools stay usable. Killing the whole tree differs per OS and is not needed for commands that normally take a fraction of a second.
- **Remote claims** (`claims: remote`) make the kit contact the git remote, so a slow network can reach the 30 s timeout. The error says so, and the next call tries again.
- **Kit messages outside next steps** could name a slash command one day. Apart from a blocked spec's `reason`, handled in D3, none of the messages seen while planning does. If one appears, it is a kit request, not a rewrite here.
- **Windows paths:** the project folder goes to the kit as the process's working folder, never as an argument, so Git Bash does not have to convert it. AC-8 runs on Windows in CI.

## Deviations

| Task | Difference | Why |
| --- | --- | --- |
| T1 | `readAnswer` takes the timeout as an optional second argument, and also refuses an answer without a text `schema` or a list of texts as `warnings` | The message states the seconds waited. Both fields are required by the tools' output schema, so an answer without them would fail in the SDK instead of giving the error of R9. |

## Amendments

### A1 · Verify round 1 (2026-12-31)

Source: verify-report.md round 1, approved by JoDi27, 2026-12-31.

| Gap | Action | Became |
| --- | --- | --- |
| G1 | Fix the code (option a): also remove `SDD_REQUIREMENTS` and `GIT_CEILING_DIRECTORIES` before running the kit | T7 |

#### Decisions

| # | Decision | Alternatives | Why |
| --- | --- | --- | --- |
| A1-1 | G1: fix the code (a) | narrow R7 and AC-8 (b) | Chosen by JoDi27. The wrong project's data came back with no error. |
| A1-2 | Add the two names to the list of removed variables | remove every `SDD_*` and `GIT_*` variable | Others are legitimate: `SDD_CLAIMS` and `GIT_SSH_COMMAND` decide how remote claims are reached, and `SDD_DOCS_DIR` only names a folder inside the project (the kit refuses an absolute path or `..`). |

What was tried on 2026-12-31, with kit v0.13.5, from a subfolder with its own `specs/`: of `GIT_CONFIG_COUNT`, `GIT_CONFIG_PARAMETERS` and `GIT_CONFIG_GLOBAL` (each setting `core.worktree`), `GIT_COMMON_DIR`, `GIT_INDEX_FILE`, `GIT_OBJECT_DIRECTORY`, `GIT_PREFIX`, `CDPATH`, `PWD` and `GIT_CEILING_DIRECTORIES`, only the last one changed the project. Of the kit's own variables, only `SDD_ROOT` and `SDD_REQUIREMENTS` can name something outside it.

#### Constitution check

| Article | How the amendment complies |
| --- | --- |
| P1 One rule source | The kit still finds the project and reads the requirements itself. |
| 2 Tests prove ACs | T7 extends AC-8's test, which must fail before the fix. |

#### Test strategy

| Acceptance criterion | Verified by |
| --- | --- |
| AC-8 | `test/tools.test.ts`: all six variables as decoys, and a start in the subfolder with `GIT_CEILING_DIRECTORIES` set to the repository's root; `test/kit.test.ts`: none of the six reaches the kit |

#### Risks

- **`SDD_REQUIREMENTS` for a file inside the project** no longer has an effect here, though the kit's message for a missing requirements file suggests it. The README says so, and names `docs_dir` in `specs/jsdd.yml` instead.
- **A project without its own git repository, inside another one** (such as a home folder under git): `GIT_CEILING_DIRECTORIES` can make the kit in a terminal pick the inner project, while the server always works on the outer one, as R7 says. The way out is `git init` in the project.
