# Decisions

The register of decisions. Settled choices get a `DEC-nn` row; open ones keep their `ND-nn` row under "Still open", with a one-line item in [BACKLOG.md](../BACKLOG.md). A spike's Recommendation, or a plan's cross-cutting Decisions row, settles an ND into a DEC here with the same reasoning, and the BACKLOG item is ticked in the same change. Plans cite the `DEC-nn` they rely on. In autonomous mode, the `sdd-product` agent's decisions go under "Assumed" as `AS-nn` rows until the owner confirms one (it becomes a `DEC-nn` row) or rejects it (it is removed, with a BACKLOG item or a spec to undo it).

## Decided

| ID | Decision | Choice | Why | Date |
|---|---|---|---|---|
| DEC-01 | Channels | The Claude Code plugin and this server are peer channels for one kit core (`skills/`, `bin/jsdd`, `templates/`, `starters/`, file formats), which lives in the kit repo. | One product, delivered to different clients without forking it. (docs/legacy/brief.md D1) | 2026-11-27 |
| DEC-02 | Where the server lives | Its own repo, `JoDi-SDD/jsdd-mcp`. | Server-only releases never reach plugin users, and the server uses the kit only at a pinned release. Reopens if the server needs kit internals beyond `bin/jsdd --json` and `skills/`. (docs/legacy/brief.md D2) | 2026-11-27 |
| DEC-03 | Versioning | Own version and release; bundles a pinned kit release and checks its version at startup. Moving to a new kit release is a pin bump. | Kit and server release independently. (docs/legacy/brief.md D3) | 2026-11-27 |
| DEC-04 | Registration | The plugin never registers the server; installing it stays optional. | Plugin users never need the server's runtime. (docs/legacy/brief.md D4) | 2026-11-27 |
| DEC-05 | Boundary rules | Core never names a channel; channels never name each other; rules have one implementation in `bin/jsdd`; the server uses only `bin/jsdd --json` and the shipped `skills/`. | Keeps one source of rules. Recorded as P1, P2, P4 in the constitution. (docs/legacy/brief.md D5) | 2026-11-27 |
| DEC-06 | Kit changes first | Milestone 1 waits on kit releases: JSON output for coverage, claiming, and ticking; atomic claims in the CLI; client-neutral skill text. | The server may not reimplement or reach around the kit. (docs/legacy/brief.md D6) | 2026-11-27 |
| DEC-07 | Transport | v1 is local stdio only, one process per session. | Simplest, and no hosted service to run. (docs/legacy/brief.md §3) | 2026-11-27 |
| DEC-08 | Claim store | Use bin/jsdd's existing store: `<git-common-dir>/sdd-claims/` locally, `refs/sdd-claims/*` on the remote in remote mode. No new store. | It is already atomic per task in both modes, and every channel calling bin/jsdd sees the same claims. Settles ND-06. (specs/001-kit-surface) | 2026-11-27 |
| DEC-09 | What the kit must provide before Milestone 1 | DEC-06 is filed as one kit request per need in JoDi-SDD/JoDi-SDD. Machine output, needed before Phase 0 exits: the kit version from a bundle (`jsdd version --json`, #42); a release tarball to pin by sha256 (#43, DEC-13); JSON for coverage (#44), claim, release and claims (#45), and done with a capped output tail (#46); additive status/next fields including a neutral `action: {skill, spec}` (#47); exclusive spec and task claims with the owner visible at once (#48); `jsdd template <name>` (#49); the stated runtime requirements of bin/jsdd (#50). Client-neutral skills, needed before the Phase 1 skills item: helper-agent prompts inside `skills/` (#51), skills that pass the Agent Skills validator (#52), and client-neutral skill text that keeps the `jsdd <command>` vocabulary (#53). How the kit groups and releases them is the kit's call. | The machine output is small and unblocks the Milestone 1 tools; the skill rewording is large and needed later. Reworded 2026-11-30: it first said "DEC-06 ships as two kit releases", but release grouping belongs to the kit (JoDi-SDD/JoDi-SDD CONTRIBUTING.md, Requests from dependents). (specs/001-kit-surface) | 2026-11-27 |
| DEC-10 | Server session rules | Each server process sets a new UUID as `JSDD_SESSION_ID`. The tick tool refuses manual checks and reports "needs a person". | Orphaned claims after a restart are acceptable until leases (FR-WORK-04/05). Manual ticks would let the agent tick its own box. (specs/001-kit-surface) | 2026-11-27 |
| DEC-11 | Bundle contents | The server bundles `skills/`, `bin/jsdd`, `templates/` and `starters/` from the pinned kit release. FR-KIT-01 is amended to match. | bin/jsdd needs templates/ and starters/ for `new` and `init`, and this keeps one copy. (specs/001-kit-surface) | 2026-11-27 |
| DEC-12 | Language and runtime | TypeScript on Node.js, with the official TypeScript MCP SDK v2 (`@modelcontextprotocol/server`). Released SDK versions only, pinned exactly; experimental APIs are allowed under that pin. | The owner prefers to maintain TypeScript. SDK 2.4.0 already ships Skills and form and URL Elicitation; Python's Skills is unreleased. Tasks are incomplete in both SDKs and are revisited when FR-LONG is planned. A documented Node requirement is acceptable. Settles ND-01. (specs/002-language-and-sdk) | 2026-11-27 |
| DEC-13 | Shipping and bundling | npm, unscoped `jsdd-mcp`, installed with `npx jsdd-mcp`, published from GitHub Actions with trusted publishing. The repository holds only the pin (kit version and the sha256 of the kit's release tarball); a build script fetches and verifies the kit into a gitignored folder, and the npm package includes it. The server runs `bash <bundle>/bin/jsdd`. Until the kit attaches a tarball, the pin is the tag plus its commit SHA, fetched with git. | Kit releases attach no files and source archives have no stable checksum; an uploaded release file has a stable sha256. npm does not reliably keep the executable bit. Settles ND-03. (specs/002-language-and-sdk) | 2026-11-27 |

## Still open

| ID | Decision | Options | Current leaning | Source |
|---|---|---|---|---|
| ND-02 | Which clients v1 is tested against | Clients that support Skills; any client with tools only | Decide from the client support matrix; if few support Skills, lead with tools. | docs/legacy/brief.md Q5 |
| ND-04 | How the supported kit range is declared and checked | One pinned version, checked at startup against `bin/jsdd --json`; a range in package metadata | One pinned version. | docs/legacy/brief.md Q7 |
| ND-05 | Where server releases are announced | Own Announce step to org Announcements; none until 1.0 | Own step, titled "JoDi-SDD MCP server vX.Y.Z". | docs/legacy/brief.md Q8 |

## Assumed

| ID | Decision | Choice | Class | Basis | Reversal | Spec | Date |
|---|---|---|---|---|---|---|---|
