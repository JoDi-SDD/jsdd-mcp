# Backlog

Open questions, spikes, and work after the MVP. The roadmap is in [PLAN.md](PLAN.md); decisions already made live in [docs/decisions.md](docs/decisions.md).

## MVP: open decisions

One line per open decision: its `ND-nn`, a one-line summary, and a suggested default. The full row (options, leaning, source) lives in `docs/decisions.md` "Still open". When a spike or spec settles it, the row moves to "Decided" there as `DEC-nn`, and the item here is ticked with a link to the spike or spec.

- [x] **ND-01 Language and runtime.** Suggested: Python, unless the TypeScript SDK supports Skills and Tasks clearly better. Settled as DEC-12 (TypeScript) by [002 Language and SDK](specs/002-language-and-sdk/spec.md).
- [x] **ND-02 Which clients v1 is tested against.** Suggested: the clients that support Skills plus one tools-only client. Settled as DEC-15 (Inspector and Codex for Milestone 1; Claude Code, VS Code Copilot and Codex for v1) by [003 Client support](specs/003-client-support/spec.md).
- [x] **ND-03 How the server ships and bundles the kit.** Suggested: PyPI with `uvx jsdd-mcp`, the build fetching the pinned kit tag. Settled as DEC-13 (npm, `npx jsdd-mcp`, pinned kit tarball sha256) by [002 Language and SDK](specs/002-language-and-sdk/spec.md).
- [x] **ND-04 How the supported kit range is declared.** Suggested: one pinned kit version, checked at startup against `bin/jsdd --json`. Settled as DEC-14 (one version, the one in `kit-pin.json`) by [004 Repository layout, build, test command, and CI](specs/004-repository-layout-build-test-command-and-ci/spec.md).
- [ ] **ND-05 Where server releases are announced.** Suggested: its own Announce step posting "JoDi-SDD MCP server vX.Y.Z" to org Announcements. Settle before the first release.
- [x] **ND-06 Claim store.** Suggested: whatever `bin/jsdd` uses today. Settled as DEC-08 by [001 Kit surface](specs/001-kit-surface/spec.md).

## Spikes

Run each with `/jsdd:spike <topic>`. The skill creates the spike spec from the entry here, one goal question per bullet.

### Kit surface

Settles ND-06, and lists the kit changes DEC-06 needs. Depends on nothing. Reads the kit at `JoDi-SDD/JoDi-SDD` (brief A1–A4, A6).

- How does `bin/jsdd` store and take claims today (location, atomicity, staleness, worktrees vs. remote), and what must change for FR-WORK-01 and FR-WORK-02?
- What do `bin/jsdd --json`, `coverage`, `claim`, and `done` expose today, and what output does the kit need to add for FR-STAT and FR-WORK-03?
- Do the kit's `skills/` follow the Agent Skills format, and which text names Claude Code-only features and needs rewording?

### Language and SDK

Settles ND-01 and ND-03. Depends on nothing.

- Which official MCP SDK, Python or TypeScript, supports the Skills and Tasks extensions and Elicitation better today?
- How would each package and install the server, and fetch and bundle a pinned kit release at build time?

### Client support

Settles ND-02. Depends on nothing.

- Which MCP clients support Skills, Elicitation, and Tasks today, and which should v1 be tested against?

## Next: after the MVP

- Leases with heartbeat and TTL, and takeover of a stale claim through `release_claim` with Elicitation. · FR-WORK-04, FR-WORK-05
  - Start with a form elicitation round trip (`input_required`) against MCP Inspector (specs/002-language-and-sdk).
- Claiming and releasing a whole spec, and ticking the acceptance criteria of a baseline, with the spec and plan tools (specs/008-atomic-claims-and-enforced-ticking).
- Resources under `jsdd://`. · FR-RES-01
- Spec, plan, decision, and scaffold tools, with Elicitation for approvals. · FR-SPEC
- `run_verification` (synchronous in v1, DEC-18). · FR-LONG-01
- Task mode for long runs (`run_verification`, `run_spec_to_pr`), once counted clients drive Tasks and the SDK's server side is complete (DEC-18).
- Skills as MCP prompts for clients without the Skills extension (DEC-17).
- Re-check client support when Codex or other clients ship MCP Skills, or VS Code makes them stable (DEC-15).
- MCP Registry entry and the documented enterprise allowlist entry (DEC-19). · FR-DIST
- v1 client check, VS Code with Copilot Free: the stdio server in a Copilot-harness session with `chat.agentHost.mcpSkills.enabled`; served skills appear as `/<server>:<skill>`, form and URL elicitation work, and the decline path refuses (DEC-15, DEC-16, specs/003-client-support).
- v1 client check, Claude Code interactive: served skills load as `<server>:<skill>`, the approval prompt appears, and names don't collide with the plugin's skills when both are installed (DEC-15, specs/003-client-support).
- Release own claims on stdin close; `run_spec_to_pr`. · FR-WORK-06, FR-LONG-02
- Clear startup message when `kit-pin.json` is missing or unreadable in an install, instead of a Node stack trace (specs/005 verify round 1, G2). · FR-KIT-02
- Run the startup version check independently of the start folder's project and of variables such as `SDD_ROOT`: today a broken `docs_dir` there stops the server, also when `JSDD_MCP_PROJECT` names a good project (specs/007 verify round 2). · FR-KIT-02
- Scheduled CI job that fails when a supported Node.js line reaches end of life or a new LTS line starts (`npm run check:node-lines`), so the matrix and `engines` follow R8 of specs/004 without waiting for a verify.
- `.mcpb` bundle for one-click install (DEC-13 follow-up, specs/002-language-and-sdk Q9).
