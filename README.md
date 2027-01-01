# jsdd-mcp

An MCP server for [JoDi-SDD](https://github.com/JoDi-SDD/JoDi-SDD), the spec-driven development kit. It delivers the kit to any MCP client: the kit's skills served over the Skills extension, and its rules enforced in tools, so the model changes spec state only through checks the server runs.

> **Not usable yet.** This repository is being set up. What it will do is in [docs/intent.md](docs/intent.md) and [PLAN.md](PLAN.md); the server builds, runs, serves the kit's skills, reports a project's status and coverage, and claims, ticks and releases tasks, but nothing is released yet.

## How it relates to the kit

The Claude Code plugin and this server are two channels for the same kit. The server:

- bundles a pinned kit release (its `skills/` and `bin/jsdd`) and checks at startup that the kit version is one it supports;
- uses the kit only through `bin/jsdd --json` and the shipped `skills/`, never its internals;
- never reimplements a rule: every check runs in `bin/jsdd`.

If the server needs something the kit doesn't expose, that is a kit change first, released, then a pin bump here.

v1 is a local stdio server. Hooks stay in the Claude Code plugin; MCP has no equivalent.

## Develop

Requirements:

- Node.js 22.18 or later on a maintained LTS line (22, 24, or 26)
- bash, and `jq` (the kit's `bin/jsdd` needs it for JSON output)
- On Windows, Git for Windows, so Git Bash provides `bash` and `tar`

Commands:

```bash
npm ci          # install dependencies
npm run build   # fetch the pinned kit into kit/, check its sha256, compile to dist/
npm test        # build, then run the test suite
```

The kit release the server bundles is set in `kit-pin.json` (version, tarball URL, sha256), and only there. Other checks CI runs:

- `npm run check:package`: pack, install, run the bundled `bin/jsdd`, and start the installed server next to a decoy kit.
- `npm run check:kit`: the kit bundle matches the pin, and no other file states a kit version.
- `npm run gate:inspector`: MCP Inspector's `tools/list --strict` and its skill verifier (`skills/list --verify --require-digests`) and a `tools/call` of each read-only tool against the server on both protocol eras. Then one session per era claims, ticks and releases tasks in a temporary project, driven by `mcpdo`.
- `npm run check:elicitation`: a form elicitation round trip on a 2025-11-25 connection, driven by MCP Inspector's `mcpdo`.
- `npm run test:inspector`: proves the Inspector checks fail when they should.

## Tools

Each tool runs the bundled `bin/jsdd` in your project and returns its JSON answer, as structured data and as text.

### Read the project

| Tool | Returns | Arguments |
| --- | --- | --- |
| `get_status` | The spec board: status, progress, claims and validity of every spec, what can be worked on next, and the coverage totals. | None |
| `get_coverage` | The requirements with the specs that cover them, and totals per priority. | All optional: `requirements` (IDs or groups, such as `FR-AUTH-01` or `FR-AUTH`), `phase` (a phase number in `PLAN.md`), `priority` (`M`, `S`, `C` or `W`), `without_spec` (`true` for only those no spec covers) |

`phase` and `requirements` add up: a requirement that matches either is included. `priority` and `without_spec` then narrow the list, but not the totals.

Where the kit suggests a next step as a slash command, `get_status` leaves that text out. The step's `action` names the skill and the spec instead.

### Work on tasks

| Tool | Does | Arguments |
| --- | --- | --- |
| `claim_task` | Claims a task for this session, so that no other session works on it. | `spec`, and `task`. Without `task`, it claims the next one that can start. |
| `tick_task` | Runs the task's own check command in your project, and ticks the task only if it passes. | `spec`, `task` |
| `release_claim` | Gives up a task that this session claimed. | `spec`, `task` |

The kit decides, and a refusal is a tool error with its reason: who holds the task and since when, or what it waits on. When a check fails, the error has its exit code and the end of its output, and the task stays claimed.

- **Nothing ticks a task without a passing check.** A task with a manual check needs a person, who ticks it in a terminal with `jsdd done <ID> <Tn> --manual "<who checked what>"`. The agent is told that a person is needed, but not the command.
- **Claims belong to one server process.** Everything your client runs through it shares them. `claim_task` answers `already_yours` for a task the session already holds. After a restart, the new server can't use the old one's claims: when you are sure that session is gone, free them with `jsdd release <ID> <Tn> --force`.
- **Checks have a time limit** of 10 minutes. To change it, set `JSDD_MCP_CHECK_TIMEOUT_SECONDS` in the server's launch configuration. A check that takes longer is stopped, with everything it started.
- **Your client may have a shorter limit for tool calls,** often a minute. When it gives up, the check is stopped too, so raise that limit if your checks take longer.

### Project folder

The server works on the project in the folder your MCP client starts it in. If your client starts servers somewhere else, set the environment variable `JSDD_MCP_PROJECT` to the project folder in the server's launch configuration:

```json
{
  "command": "jsdd-mcp",
  "env": { "JSDD_MCP_PROJECT": "/path/to/your/project" }
}
```

Inside a git repository, the project is always the one at the repository's root, also when you name a subfolder. If the folder doesn't exist or has no `specs/`, the server still starts, and each tool returns an error that names the folder.

Variables in the server's environment that would point the kit or git at another project, such as `SDD_ROOT`, `SDD_REQUIREMENTS` or `GIT_DIR`, are ignored. If your project keeps its docs outside `docs/`, set `docs_dir` in `specs/jsdd.yml`.

## Startup check

Before it answers anything, the server checks the kit bundled in its own package and runs its `bin/jsdd version --json`. Then it loads the bundled skills. It never uses another copy of the kit. If either step fails, the server exits with code 1 and writes a message to stderr, which your MCP client shows in its server log:

| Message starts with | Meaning and fix |
| --- | --- |
| `the bundled kit is incomplete` | Files are missing from the install. Reinstall `jsdd-mcp`, or run `npm run build` in a checkout. |
| `bash is required` | No `bash` was found. On Windows, install Git for Windows (Git Bash). |
| `could not read the bundled kit version` | `bin/jsdd` failed. The lines after the message are its own output; a missing `jq` shows up here. |
| `the bundled kit is version X, but this jsdd-mcp was built for kit Y` | The bundle doesn't match the version this server was built and tested with. Reinstall, or rebuild. |
| `a bundled skill can't be served` | A skill in the bundle is damaged or missing its `SKILL.md`. The message names the skill and the problem. Reinstall `jsdd-mcp`, or run `npm run build` in a checkout. |

## License

[MIT](LICENSE)
