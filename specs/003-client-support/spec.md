---
id: 003
title: "Client support"
type: spike
status: done
phase: 0
depends_on: []
refs:
  - "BACKLOG.md Spikes: Client support"
  - "PLAN.md Phase 0 Spikes: Client support · ND-02"
updated: 2026-12-12
---

# 003 · Client support

<!--
A spike answers questions and settles decisions; it does not ship production code. Run it with /jsdd:spike 003:
the spike-researcher agent prepares a briefing and questions, you answer and add information over as many sessions
as it takes, and everything learned is recorded here. Prototypes are throwaway and live under specs/003-*/prototype/.
Progress counts the checkboxes in Goal questions, Questions for you, and Deliverables.
-->

## Inbox

<!-- Drop notes, links, constraints, or decisions here at any time, in any form. The next /jsdd:spike session moves them into the Log and Findings and clears this section. -->

## Why

<!-- The decision this spike unblocks, and the BACKLOG.md MVP items it settles. -->

Settles **ND-02** (which clients v1 is tested against). Phase 1's Milestone 1 must be "tested with MCP Inspector and from at least one client", and how much the server leans on Skills, Elicitation and Tasks (FR-SKL, FR-LONG, the elicitation-based flows) depends on which clients support them. The suggested answer in ND-02 is the clients that support Skills plus one tools-only client; if few clients support Skills, the server leads with tools. Closing it is one of the Phase 0 exit criteria.

## Goal questions

<!-- What the spike must answer, from BACKLOG.md. Ticked once Findings answers it completely. -->

- [x] **G1** Which MCP clients support Skills, Elicitation, and Tasks today, and which should v1 be tested against?

## Briefing

<!-- Prepared by the spike-researcher agent: what the repository and current docs already say, with sources. -->

### What the repository already says

- Known: ND-02 is open, with options "clients that support Skills" or "any client with tools only" (docs/decisions.md, Still open).
- Known: transport is local stdio only (DEC-07). Clients that only reach remote servers (claude.ai web, ChatGPT) are out of reach without a bridge.
- Known: Milestone 1 must be "tested with MCP Inspector and from at least one client" (PLAN.md, Phase 1).
- Known: the success criteria count only clients other than Claude Code: enforcement proven in one, the full flow usable in two or more (docs/intent.md, Success criteria 1–2).
- Known: "Tools work in every client; skills reach the clients that support the Skills extension" (docs/intent.md, Users).
- Known: Skills are a Phase 1 Must (FR-SKL-01..03). Elicitation is needed by FR-SPEC-02 (S) and FR-WORK-05 (S). Tasks are needed by FR-LONG-01 (S) and FR-LONG-02 (C) (docs/requirements.md).
- Known: TS SDK 2.4.0 ships Skills (`loadSkills`) and form and URL Elicitation, and works on both the 2025-11-25 and 2026-07-28 revisions. Server-side 2026-07-28 Tasks are incomplete (DEC-12; specs/002 Researched).
- Known: every acceptance criterion needs an automated test or a recorded manual check (constitution, Engineering article 2). P4 forbids naming a client in code or served content; project docs may.
- Known: the tick tool refuses manual checks, so the model can't approve its own work (DEC-10).
- Known: the foundations item already plans a CI check that a minimal `loadSkills` server passes Inspector's skill verifier (PLAN.md, Foundations).
- Suggested: test against the clients that support Skills plus one tools-only client, and lead with tools if few support Skills (BACKLOG.md ND-02).
- Unknown: which clients the owner and target users use; whether v1 must work end to end without Skills or Elicitation; how many clients to test; manual or automated client testing.

### Researched: client support matrix

All checked 2026-12-12 unless a date is given. Source keys follow the table.

| Client (spec revision) | Skills ext. | Form elicit. | URL elicit. | Tasks | stdio | Tools | Prompts | Resources | Headless / scripting | OS |
|---|---|---|---|---|---|---|---|---|---|---|
| **MCP Inspector** 2.x: web, CLI, TUI, `mcpdo` (legacy by default; `auto`; `modern` = 2026-07-28) [O] | Partial: verifier only (`skills/list --verify --require-digests`, exit 7/8/9); since 2.6.0, on SDK `ext/skills` since 2.13.0 [A,B,O] | Yes [O] | Yes [O] | Yes, legacy and modern; `input_required` → `tasks/update` [O] | Yes | Yes | Yes | Yes, incl. `resources/directory/read` | `--cli --format json` with stable exit codes; `mcpdo` for scripted multi-step flows (`elicitation/respond`) [O] | Any OS with Node |
| **Claude Code** (TS SDK 2.0 runtime negotiates 2026-07-28, else falls back) [C] | Beta since v2.1.331; not in `claude -p`, Agent SDK, GitHub Actions or cloud sessions. Needs a recent model and a direct Anthropic connection; off for Team/Enterprise until an admin enables it [C,D] | Yes [C] | Yes: on 2026-07-28, and earlier revisions for stdio servers since v2.1.287 [C] | Yes since v2.1.304, 2026-07-28 only; not in `-p` [C] | Yes | Yes | Yes [C] | Yes [C] | `claude -p --mcp-config … --strict-mcp-config`, stream-json. In `-p` an elicitation inside a task cancels the task [C] | Not checked |
| **Claude Desktop chat / claude.ai** (2025-era `initialize` per [P], 2026-07-31) | "Claude" beta for connectors [B,D]. Desktop doesn't support skills from connectors; local `claude_desktop_config.json` servers: unknown [C,D] | GA "in Claude"; surfaces not listed [D] | Same as form [D] | In new chats, with connectors that support Tasks [D] | Desktop yes; web remote only [P] | Yes | Unknown | Unknown | None | macOS, Windows (not rechecked) |
| **VS Code + GitHub Copilot** (2025-11-25 per [F,P]) | Experimental, off by default: `chat.agentHost.mcpSkills.enabled`, Copilot harness only, invoked as `/<server>:<skill>` after an "Allow Skills from <server>?" consent [S]. Conflict resolved 2026-12-12: [F]'s "not an MCP capability" line is about prompts vs skills; [B,E] "on by default" is stale | Yes, during an active turn; cancelled in Autopilot [F] | Yes, same rule [F] | Not documented [F] | Yes | Yes | Not in Copilot sessions (editor `/mcp.<server>.<prompt>` only) [F] | Only inside MCP Apps [F] | Copilot CLI `copilot -p` shares the user MCP config [F,Q]; elicitation under `-p` unknown | macOS, Linux, Windows |
| **Cursor, renamed Grok Build 2026-11-30** (revision not published [P]) | Not mentioned [A,G] | "Supported", mode not stated [G] | Unknown | Not mentioned | Yes | Yes | Yes [G] | Yes [G] | Unknown for MCP | Not checked |
| **Codex CLI / ChatGPT** (Codex: MRTR `input_required` merged 2026-07-28, PR #35725 [H]) | ChatGPT "Partial" in [A], but "planned; skill import rolled back November 2026" in [B] | Codex: yes for custom servers (PR #17043, 2026-04) [H] | Unknown (third-party says pending) | Unknown | Codex yes; ChatGPT remote HTTP only [H,R,P] | Yes | Unknown | Unknown | `codex exec`; elicitation there unknown | Not checked |
| **Gemini CLI** (2025-06-18 per [P]); replaced by Antigravity CLI for unpaid and Google One users 2026-06-18 [I] | Not mentioned [I] | Not mentioned [I] | Not mentioned | Not mentioned | Yes | Yes | Yes, as slash commands [I] | Yes, `@server://…` [I] | `-p`, `--output-format json/stream-json`, exit codes [I] | Not checked |
| **Goose** | Planned [B] | Yes, desktop and CLI; 5-minute timeout [J] | Not mentioned [J] | Unknown | Yes | Yes | Unknown | Unknown | Not checked | Not checked |
| **Zed** (links 2025-11-25 [K]) | Not mentioned | Not supported; "contributions welcome" [K] | No | Not mentioned | Yes | Yes | Yes [K] | Not mentioned | None found | Not checked |
| **JetBrains AI Assistant** 2026.3 | No; skills are an IDE feature [L] | Not mentioned | Not mentioned | Not mentioned | Yes | Yes | Not mentioned | Not mentioned | None found | Win/macOS/Linux |
| **Windsurf, now Devin Desktop** (legacy Cascade) | Unknown | No, open feature request [N] | No | Unknown | Yes | Yes (100-tool cap) | Unknown | Unknown | Devin CLI; MCP behaviour unknown | Not checked |
| **Continue** | Not mentioned | Not mentioned | Not mentioned | Not mentioned | Yes | Yes, agent mode only [M] | Unclear [M] | Not mentioned | Not checked | Not checked |
| **Cline** | Unknown | Unknown | Unknown | Unknown | Unknown | Unknown | Unknown | Unknown | Unknown | Unknown |
| Other hosts with Skills [A,B] | fast-agent (beta), MCPJam Inspector (beta, v3.17.0), mcpc (beta, v0.7.0), Glean (beta), Cherry Studio (merged, unreleased), opencode (behind a flag) | | | | | | | | fast-agent and mcpc can be scripted | |

- The official extension matrix [A] still shows blank Skills cells for Claude Code and VS Code, which shipped in November 2026 [B,C,E]; treat it as stale (community-maintained).
- Only Claude Code [C], Claude connectors [D] and Inspector [O] drive Tasks in practice; [A] lists only Microsoft Agent Framework (Partial).
- Most clients are still on the 2025-era `initialize` protocol [P, 2026-07-31]. The server must serve both eras; TS SDK 2.4.0 does, with an elicitation shim for 2025 clients (specs/002).
- On a 2026-07-28 connection a legacy `elicitInput` call errors; use MRTR `inputRequired(...)` instead [O].
- Claude Code names MCP skills `<server>:<skill>`, shows at most 100 per server, and scans only some connectors' skills [C].
- Name changes: Cursor is now Grok Build (2026-11-30), Windsurf docs live at Devin Desktop, Gemini CLI was replaced by Antigravity CLI for some users.
- No headless Skills in any real client found: Claude Code has none in `-p`, so the only automated Skills check is Inspector's verifier, which checks the server but loads nothing into a model.

Sources:
- [A] modelcontextprotocol.io/extensions/client-matrix
- [B] github.com/modelcontextprotocol/ext-skills docs/implementations.md
- [C] code.claude.com/docs/en/mcp
- [D] claude.com/changelog/mcp-servers-now-deliver-skills and /changelog/mcp-elicitation (2026-11-24)
- [E] techcommunity.microsoft.com, "Skills over MCP are now available in VS Code" (2026-11-18)
- [F] code.visualstudio.com/api/extension-guides/ai/mcp and /docs/copilot/chat/mcp-servers (2026-12-09)
- [G] docs.grok.com/build/agents-window/mcp (cursor.com/docs/context/mcp redirects here)
- [H] learn.chatgpt.com/docs/extend/mcp?surface=cli; github.com/openai/codex PRs #17043 and #35725
- [I] geminicli.com/docs/tools/mcp-server (2026-12-08) and /docs/cli/headless
- [J] goose-docs.ai/docs/guides/mcp-elicitation
- [K] zed.dev/docs/ai/mcp
- [L] jetbrains.com/help/ai-assistant/mcp.html (2026.3)
- [M] docs.continue.dev/customize/deep-dives/mcp
- [N] docs.devin.ai/desktop/cascade/mcp; windsurf.canny.io elicitation feature request
- [O] modelcontextprotocol.io/docs/2026-07-28/tools/inspector/{cli,mcpdo,protocol-eras}
- [P] zuplo.com/learn/mcp/compatibility (third party; client rows verified 2026-07-31)
- [Q] docs.github.com Copilot CLI command reference
- [R] developers.openai.com/plugins/build/mcp-server
- [S] code.visualstudio.com/docs/copilot/customization/agent-skills (2026-12-09)

### Researched: Copilot for enterprises, and Codex (2026-12-12)

- Copilot Free includes agent mode, MCP servers and Copilot CLI (docs.github.com/en/copilot/get-started/plans). Free/Pro users are not governed by the "MCP servers in Copilot" policy (docs.github.com concepts/customizations/mcp). Free works in the Copilot harness that MCP Skills need (GitHub changelog 2026-11-16). Nothing found bars Skills on Free. Free chat limits under usage-based billing (since June 2026) are unstated.
- Trials: Copilot Pro one-time 30-day trial (payment method needed); Copilot Business only through a 30-day GitHub Enterprise Cloud trial (one docs page contradicts this). New self-serve Business sign-ups for GitHub Free/Team orgs reportedly paused since 2026-04-22 (search summary only, unverified).
- Copilot Business/Enterprise: "MCP servers in Copilot" is off by default; enterprise overrides org. In Visual Studio, the policy off disables agent mode and MCP entirely (learn.microsoft.com, 2026-10-14).
- Allowlist (GA, recommended): `allowedMcpServers` / `deniedMcpServers` in the enterprise `managed-settings.json`; stdio servers match on `serverCommand` (command plus args, exact); deny wins; an unresolved `${VAR}` blocks; needs the MCP policy on and "Restrict MCP access to registry servers" = "Allow all" (docs.github.com configure-enterprise-allowlist). Registry-only mode (preview, not recommended): the server must be in the org registry with a matching ID.
- No Skills- or Elicitation-specific enterprise policy found; unknown whether admins can lock `mcpSkills`.
- Admin checklist for this server: enable "MCP servers in Copilot"; keep "Allow all" or add an allowlist entry whose `serverCommand` exactly matches the documented, version-pinned launch command; for registry-only orgs, a registry entry with a matching ID; users enable `chat.agentHost.mcpSkills.enabled`.
- VS Code Elicitation: form and URL during an active turn; cancelled in Autopilot, declined with no active turn (code.visualstudio.com/api/extension-guides/ai/mcp, 2026-12-09).
- Copilot CLI 1.0.125 (2026-12-11): local and remote MCP; skills come from agent plugins, no source for MCP-served Skills; elicitation only in third-party trackers; in `-p`, project servers load only in trusted dirs unless `GITHUB_COPILOT_PROMPT_MODE_WORKSPACE_MCP=true`.
- Copilot cloud agent: MCP tools only (no prompts or resources), accepts stdio servers, no documented elicitation, off by default for Business/Enterprise. Treat as tools-only.
- Other Copilot surfaces: Visual Studio documents stdio, tools, prompts, resources, sampling (no elicitation or Skills); JetBrains Copilot has elicitation since 1.5.57, MCP-served Skills not mentioned; Xcode and Eclipse: MCP GA, no elicitation or Skills documented.
- Codex CLI 0.177.3 (2026-12-11): stdio servers in `~/.codex/config.toml`; form elicitation works (PRs #17043, #41447; `approval_policy.granular.mcp_elicitations`); URL mode not found; in `codex exec` elicitation is undocumented and likely auto-rejected under `approval_policy = never` (inference). **No MCP Skills** (ext-skills: planned, import rolled back November 2026). Resources likely, prompts unconfirmed, no Tasks. Verdict: manual client for tools plus form elicitation; headless client for tools only (status, claim, tick, refusal path).
- Claude Code Skills need a paid Claude plan. (Correction 2026-12-12: the owner does hold a Claude plan; see Log, answer to Q14.)

## Questions for you

<!-- Prepared by the agent, highest impact first; each says which goal questions it serves, why it matters, the options, and a suggested answer. Ticked when answered or skipped. -->

- [x] **Q1** Which MCP clients do you and your intended first users actually work in day to day? (G1) *Why:* success criterion 2 needs two clients other than Claude Code, and testing clients nobody uses proves little. *Options:* VS Code + Copilot / Grok Build (Cursor) / Codex CLI / Gemini or Antigravity CLI / Zed / JetBrains / Goose / other. *Suggested:* VS Code + Copilot plus one terminal agent (Codex CLI or Gemini CLI): VS Code is the only non-Claude host with Skills shipped, and both are cross-platform.
- [x] **Q2** Should Claude Code be one of the v1 test clients, or only a reference? (G1) *Why:* it is the most complete client (Skills, both Elicitation modes, Tasks), but the intent excludes it from the success criteria and plugin users don't need the server (DEC-04). *Options:* counted test client / reference with manual checks only / not tested. *Suggested:* reference with manual checks: the only real host showing Skills, Elicitation and Tasks together.
- [x] **Q3** Must v1 work in a client that supports only tools (no Skills, no Elicitation)? (G1) *Why:* most clients lack Skills, and Zed and Devin Desktop lack Elicitation. *Options:* full flow in tools-only clients / enforcement tools only (status, claim, tick) / not supported. *Suggested:* enforcement tools only, matching "Tools work in every client; skills reach the clients that support the extension".
- [x] **Q4** When the client can't elicit, what should approval steps (FR-SPEC-02, FR-WORK-05 takeover) do? (G1) *Why:* a second "confirm" tool call would let the model approve itself (compare DEC-10). *Options:* refuse with "needs a person, client has no elicitation" / confirm-token tool / skip approval. *Suggested:* refuse with a clear message.
- [x] **Q5** Should the server also offer each skill as an MCP prompt for clients without the Skills extension? (G1) *Why:* Gemini CLI, Zed and Grok Build support prompts, VS Code Copilot doesn't expose them; it adds surface no requirement asks for. *Options:* no / prompts / rely on FR-SKL-03 resources only. *Suggested:* no for v1, as a backlog item.
- [x] **Q6** How many real clients, beyond Inspector, must pass before Milestone 1, and before v1? (G1) *Why:* each client adds a manual checklist per release and may need a paid plan. *Options:* 1 / 2 / 3 or more. *Suggested:* Milestone 1: Inspector plus one (VS Code); v1: two clients other than Claude Code (success criterion 2).
- [x] **Q7** Should client testing be automated, manual, or both? (G1) *Why:* Inspector CLI and `mcpdo` script Skills, Elicitation and Tasks reliably; model-driven headless runs are flaky and limited. *Options:* Inspector in CI plus a recorded manual checklist per real client / also automate one headless agent run / all manual. *Suggested:* Inspector in CI plus recorded manual checks.
- [x] **Q8** Is it acceptable for v1 to depend on client features that are still beta? (G1) *Why:* Skills in both Claude Code and VS Code are beta since November 2026. *Options:* yes, documented as beta / only claim GA features / wait. *Suggested:* yes, with project docs saying which clients have it in beta.
- [x] **Q9** Should Task mode for FR-LONG stay in v1, given that only Claude Code and Inspector drive Tasks? (G1) *Why:* server-side 2026-07-28 Tasks in the TS SDK are incomplete (DEC-12), and no counted client supports them. *Options:* keep as Should, with a synchronous fallback / defer Task mode until after v1 / drop. *Suggested:* synchronous verification in v1, Task mode deferred.
- [x] **Q10** Which clients can you test with your existing accounts and plans? (G1) *Why:* Copilot, Grok Build, Codex and Claude Skills need paid plans, some need org settings. *Options:* list what you pay for / willing to add one / free clients only (Inspector, Goose, Zed, Gemini/Antigravity). *Suggested:* pick from plans you already hold.
- [x] **Q11** Do the manual real-client checks need Windows before 1.0, or is Inspector CI on Windows enough? (G1) *Why:* specs/002 Q10 requires Windows with Git Bash before 1.0. *Options:* Inspector CI on Windows only / one manual Windows client pass before 1.0 / every release. *Suggested:* Inspector CI on all three OSes plus one manual Windows client pass before 1.0.
- [x] **Q12** How should success criterion 2 (full flow in two or more clients other than Claude Code) be met, given VS Code Copilot is the only one with MCP Skills, and only experimentally? (G1) *Options:* count Claude Code (needs a Claude plan) / add a scriptable Skills client (fast-agent, mcpc, MCPJam) as the second / relax it to one Skills client (VS Code Copilot) plus Codex as a tools-and-elicitation client / defer until more clients ship Skills. *Suggested:* relax it: VS Code Copilot for the full flow plus Codex for tools and elicitation.
- [x] **Q13** How do you verify the Copilot path without a paid plan? (G1) *Options:* Copilot Free for the manual checklist / one-time Pro trial around release / 30-day Enterprise Cloud trial to also exercise admin policy / rely on enterprise users' reports. *Suggested:* Copilot Free for routine checks; one Enterprise Cloud trial before 1.0 only if the admin steps must be proven, otherwise document them as untested.
- [x] **Q14** Does Q2 (Claude Code as a counted test client) stand, given you hold no Claude plan? (G1) *Options:* get a plan / downgrade to an optional check by contributors / drop it. *Suggested:* downgrade to an optional check.
- [x] **Q15** Should the project help enterprise admins enable the server? (G1) *Options:* publish to the MCP Registry with a stable server ID and document an exact allowlist entry with a pinned version / document only the policy toggles / nothing. *Suggested:* registry entry plus a documented allowlist snippet.

## Log

<!-- Append-only, oldest first: "- YYYY-MM-DD · <source> · <what was answered, added, or found>". -->

- 2026-12-12 · research · Client support matrix built (Briefing). Only Claude Code and VS Code 1.147+ serve Skills, both beta since November 2026, and VS Code docs conflict. Only Claude Code (and Claude connectors) drive Tasks among real clients. MCP Inspector is the only client that scripts Skills, Elicitation and Tasks. Most clients are still on the 2025-era protocol. Q1–Q11 drafted.
- 2026-12-12 · answer to Q2 · Claude Code is a counted v1 test client, with the same checklist as the other clients (not just a reference).
- 2026-12-12 · answer to Q3 · In tools-only clients (no Skills, no Elicitation), v1 must support the enforcement tools only (status, claim, tick); skills reach only clients with the Skills extension.
- 2026-12-12 · answer to Q4 · When the client can't elicit, approval steps (FR-SPEC-02 approval, FR-WORK-05 takeover) refuse with a clear message that a person is needed; no confirm-token tool, no skipping.
- 2026-12-12 · answer to Q1, Q10 · The owner has only Codex (no Copilot or other paid client plan). The owner wants Copilot integration to work for enterprises, "as most use them".
- 2026-12-12 · research · Copilot and Codex follow-up (Briefing, "Copilot for enterprises, and Codex"). Copilot Free covers agent mode and MCP; MCP-served Skills in VS Code are experimental and off by default (doc conflict resolved). Enterprise admins must turn on "MCP servers in Copilot" (off by default) and allowlist the exact launch command. Codex supports tools and form elicitation, not MCP Skills. Claude Code Skills need a Claude plan the owner doesn't hold. Q12–Q15 added.
- 2026-12-12 · answer to Q14 · "dude, we are in claude, how do I not have a paid plan???" The owner has a Claude plan; the research inference that they held none was wrong, and Q2 (Claude Code as a counted test client) stands. The Q1/Q10 answer "only Codex" means Codex is the only client plan besides Claude.
- 2026-12-12 · answer to Q12 · Relax success criterion 2: VS Code Copilot for the full flow with skills, plus Codex for tools and form elicitation.
- 2026-12-12 · answer to Q13 · Copilot Free for routine checks; one 30-day Enterprise Cloud trial before 1.0 only if the admin steps must be proven, otherwise documented as untested.
- 2026-12-12 · answer to Q15 · Publish to the MCP Registry under a stable server ID and document an exact allowlist entry with a pinned version.
- 2026-12-12 · answer to Q6 · Milestone 1 needs MCP Inspector plus Codex (enforcement is tools only). Claude Code and VS Code Copilot join for v1.
- 2026-12-12 · answer to Q7 · Inspector scripted in CI, plus a recorded manual checklist per real client per release.
- 2026-12-12 · answer to Q8 · v1 may rely on Skills while it is beta (Claude Code) or experimental (VS Code Copilot); project docs say which clients and how to turn it on.
- 2026-12-12 · answer to Q9 · Defer Task mode: v1 runs verification synchronously; Task mode for FR-LONG goes to the backlog.
- 2026-12-12 · answer to Q5 · No skills-as-prompts in v1; a backlog item. FR-SKL-03 resources already make skill files readable.
- 2026-12-12 · answer to Q11 · Windows is covered by Inspector in CI only; no manual Windows pass in a real client.

## Findings

<!-- Per goal question. Label each point as a decision (by the user), a fact (with source), or an assumption (to confirm). -->

### G1

- **fact** Skills are served by Claude Code (beta, interactive only) and VS Code 1.147+ (beta, docs conflict); no other mainstream client has shipped them (Briefing [B,C,E,F]).
- **fact** Form Elicitation: Claude Code, Claude Desktop/claude.ai, VS Code Copilot, Codex CLI, Goose, Inspector. Not Zed, not Devin Desktop (Briefing).
- **fact** Tasks: only Claude Code, Claude connectors and Inspector (Briefing [C,D,O]).
- **fact** Inspector CLI and `mcpdo` can script Skills verification, Elicitation and Tasks with stable exit codes; no real client loads skills headlessly (Briefing [O,C]).
- **decision** Claude Code is a counted v1 test client (Q2). Open: whether it counts toward success criterion 2, which today names only clients other than Claude Code (docs/intent.md).
- **decision** Tools-only clients get the enforcement tools (status, claim, tick); the full flow needs Skills (Q3).
- **decision** Target client for enterprises: GitHub Copilot (VS Code), because most enterprises use it (Q1).
- **fact** The owner holds a Claude plan (Claude Code) and Codex; no Copilot plan today (Q10, Q14).
- **fact** Copilot Free is enough to test the Copilot path in VS Code; MCP Skills there are experimental and off by default (Briefing, Copilot follow-up).
- **fact** Enterprise use needs an admin to turn on "MCP servers in Copilot" (off by default) and, if an allowlist is used, list the exact launch command (Briefing).
- **fact** Codex supports tools and form elicitation but not MCP Skills, so it can't run the full flow (Briefing).
- **fact** Success criterion 2 can't be met as written today: VS Code Copilot is the only client other than Claude Code with MCP Skills.
- **decision** Success criterion 2 is relaxed: VS Code Copilot runs the full flow with skills, and Codex covers tools plus form elicitation (Q12). docs/intent.md needs this change.
- **decision** Q2 stands: Claude Code is a counted test client; the owner has a Claude plan (Q14).
- **decision** The Copilot path is verified on Copilot Free for routine checks; one 30-day GitHub Enterprise Cloud trial before 1.0 only if the admin steps must be proven, otherwise they are documented as untested (Q13).
- **decision** Help enterprise admins: publish to the MCP Registry under a stable server ID, and document an exact allowlist entry with a pinned version (Q15).
- **decision** Milestone 1 clients: MCP Inspector plus Codex (Q6).
- **decision** v1 clients: Claude Code, VS Code Copilot and Codex, with Inspector (Q2, Q12, Q14).
- **decision** Testing: Inspector scripted in CI, plus a recorded manual checklist per real client per release (Q7).
- **decision** v1 may rely on Skills while beta or experimental in clients, documented (Q8).
- **decision** Task mode deferred past v1; verification runs synchronously (Q9).
- **decision** No skills-as-prompts fallback in v1; backlog item (Q5).
- **decision** Windows: Inspector CI on all three OSes; no manual Windows pass in a real client (Q11).
- **decision** Without Elicitation, approval steps refuse with a message that a person is needed (Q4).

## Recommendation and decisions

<!-- Drafted when every goal question is answered, and agreed with the user. -->

| Decision | Choice | Alternatives considered | Why |
| --- | --- | --- | --- |
| Test clients (settles ND-02) | Milestone 1: MCP Inspector plus Codex CLI. v1: Inspector, Claude Code, VS Code with GitHub Copilot, and Codex CLI. Copilot is the enterprise target and the full-flow client with MCP-served Skills; Codex covers tools and form Elicitation; Claude Code is counted. v1 may rely on Skills while beta (Claude Code) or experimental (VS Code), documented with how to turn it on. | Only clients with Skills; any tools-only client; a scriptable Skills client (fast-agent, mcpc, MCPJam) | Most enterprises use Copilot (Q1); only Claude Code and VS Code serve MCP Skills today, neither as stable; Codex is the owner's other client and enforcement needs tools only (Q2, Q6, Q8, Q12, Q14). |
| How clients are tested | Inspector scripted in CI (CLI and `mcpdo`) on Linux, macOS and Windows; a recorded manual checklist per real client per release. Copilot is checked on Copilot Free; one 30-day GitHub Enterprise Cloud trial before 1.0 only if the admin steps must be proven, otherwise they are documented as untested. | Automated headless agent runs; all manual; a manual Windows client pass | Inspector scripts Skills, Elicitation and Tasks reliably; model-driven runs are flaky and `claude -p` has no Skills; the constitution allows recorded manual checks (Q7, Q11, Q13). |
| Clients without Skills or Elicitation | Tools-only clients get the enforcement tools (status, claim, tick); skills reach only clients with the Skills extension, with no prompts fallback in v1. When the client can't elicit, approval steps (FR-SPEC-02, FR-WORK-05 takeover) refuse with a message that a person is needed. | Full flow everywhere; skills as prompts; a confirm-token tool; skipping approval | Matches the intent ("Tools work in every client"); a second tool call would let the model approve itself, against DEC-10 (Q3, Q4, Q5). |
| Task mode | Deferred past v1: `run_verification` runs synchronously; Task mode for FR-LONG goes to the backlog. | Keep as Should with a synchronous fallback; drop | Only Claude Code and Inspector drive Tasks, and server-side Tasks in TS SDK 2.4.0 are incomplete (DEC-12) (Q9). |
| Enterprise admin support | Publish to the MCP Registry under a stable server ID, and document an exact allowlist entry (`serverCommand`) with a pinned version, plus the "MCP servers in Copilot" policy toggle. | Document toggles only; nothing | The policy is off by default for Business and Enterprise, and allowlists match the exact launch command; registry-only orgs can't run it otherwise (Q15). |

## Deliverables

- [x] Every goal question answered, and the recommendation agreed with the user
- [x] BACKLOG.md items settled by this spike updated

## Follow-ups

<!-- New specs, BACKLOG items, experiments, or open questions this spike created. -->

Doc changes the decisions need (applied 2026-12-12 with DEC-15 to DEC-19):

- docs/intent.md success criterion 2: relax "full flow in two or more clients other than Claude Code" to the full flow in VS Code Copilot plus tools and form Elicitation in Codex.
- docs/requirements.md: FR-LONG-01 drops "as a Task" for v1 (Task mode to the backlog); FR-SPEC-02 and FR-WORK-05 add the refusal when the client can't elicit; a new requirement for the MCP Registry entry and the documented allowlist entry.
- PLAN.md Milestone 1: "tested with MCP Inspector and Codex CLI".
- BACKLOG.md: skills as MCP prompts for clients without the Skills extension; Task mode for FR-LONG; re-check client support when Codex or others ship MCP Skills.


Things to try (from research). Placed 2026-12-12, agreed with the owner: the Inspector CI gate and the legacy elicitation-shim check are checks under the PLAN.md Phase 1 server skeleton item (the foundations item closed with spec 004); the `mcpdo` form and URL elicitation script, Codex interactive and `codex exec` are Milestone 1 client checks in PLAN.md; the VS Code Copilot Free check (which absorbs the VS Code 1.147+ item) and the Claude Code interactive check are BACKLOG.md "Next" items. Dropped: the Gemini variant of the tools-only run (Codex covers it), fast-agent or mcpc as a CI Skills client (DEC-16), and the Tasks half of the `mcpdo` script (DEC-18).


- Inspector CI gate: `skills/list --verify --require-digests` and `tools/list --strict` on both `legacy` and `modern` eras against the skeleton server (~2 h; extends the planned foundations check).
- `mcpdo` script for a form and a URL elicitation round trip, plus a modern task reaching `input_required`, on a throwaway TS SDK 2.4.0 server (~half a day).
- Confirm a 2025-11-25 client gets elicitation through the SDK shim, Inspector in `legacy` era (~1 h).
- VS Code 1.147+: do a stdio server's skills appear with `chat.agentHost.mcpSkills.enabled`, and do prompts and resources show up? Settles the doc conflict (~1–2 h).
- Claude Code, interactive: load served skills as `jsdd-mcp:<skill>`, check the approval prompt and name collisions with the plugin's skills (~1 h).
- Tools-only headless run (`codex exec` or `gemini -p --output-format json`) that claims and ticks one task, to judge whether an automated real-client check is stable (~half a day).
- fast-agent or mcpc as a scriptable client that loads skills, as a possible CI Skills client (~1–2 h).
- VS Code on Copilot Free: stdio server in a Copilot-harness session with `mcpSkills` on; check `/jsdd-mcp:<skill>`, form and URL elicitation, and the decline path. Settles whether Free is enough (~1–2 h).
- Codex `codex exec` with `default_tools_approval_mode="auto"`: trigger an elicitation and record decline vs cancel. Decides whether Codex can be the automated real-client check (~2 h).
- Codex interactive: confirm form elicitation with default `on-request` and with `mcp_elicitations=true`; try URL mode (~30 min).

## Changelog

- 2026-12-12 Created.
- 2026-12-12 Briefing and questions Q1–Q11 prepared; status in-progress.
- 2026-12-12 Q2–Q4 answered.
- 2026-12-12 Q1, Q10 answered.
- 2026-12-12 Copilot and Codex research added; VS Code Skills cell corrected; Q12–Q15 added.
- 2026-12-12 Q12–Q15 answered; corrected the Claude plan assumption.
- 2026-12-12 Q6–Q9 answered.
- 2026-12-12 Q5, Q11 answered; G1 answered; recommendation drafted.
- 2026-12-12 Recommendation agreed; written as DEC-15 to DEC-19; intent, requirements, PLAN.md and BACKLOG.md updated.
- 2026-12-12 Verified and closed: every question answered and logged, DEC-15 to DEC-19 recorded, ND-02 ticked, follow-ups placed in PLAN.md and BACKLOG.md.
