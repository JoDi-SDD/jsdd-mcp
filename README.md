# jsdd-mcp

An MCP server for [JoDi-SDD](https://github.com/JoDi-SDD/JoDi-SDD), the spec-driven development kit. It delivers the kit to any MCP client: the kit's skills served over the Skills extension, and its rules enforced in tools, so the model changes spec state only through checks the server runs.

> **Not usable yet.** This repository is being set up. What it will do is in [docs/intent.md](docs/intent.md) and [PLAN.md](PLAN.md); the server builds, runs, and serves the kit's skills, but it has no tools yet and nothing is released.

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
- `npm run gate:inspector`: MCP Inspector's `tools/list --strict` and its skill verifier (`skills/list --verify --require-digests`) against the server on both protocol eras.
- `npm run check:elicitation`: a form elicitation round trip on a 2025-11-25 connection, driven by MCP Inspector's `mcpdo`.
- `npm run test:inspector`: proves the two Inspector checks fail when they should.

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
