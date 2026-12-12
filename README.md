# jsdd-mcp

An MCP server for [JoDi-SDD](https://github.com/JoDi-SDD/JoDi-SDD), the spec-driven development kit. It delivers the kit to any MCP client: the kit's skills served over the Skills extension, and its rules enforced in tools, so the model changes spec state only through checks the server runs.

> **Not usable yet.** This repository is being set up. What it will do is in [docs/intent.md](docs/intent.md) and [PLAN.md](PLAN.md); an empty server builds and runs, but it has no tools yet and nothing is released.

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

The kit release the server bundles is set in `kit-pin.json` (version, tarball URL, sha256), and only there. Other checks CI runs: `npm run check:package` (pack, install, run the bundled `bin/jsdd`), `npm run verify:skills` (MCP Inspector skill verifier on the bundled skills), and `npm run check:kit`.

## License

[MIT](LICENSE)
