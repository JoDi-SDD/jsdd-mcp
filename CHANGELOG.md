# Changelog

## Unreleased

- Repository set up with the design brief in `docs/brief.md`.
- Set up for spec-driven development: intent, constitution, requirements, decisions, backlog, and plan, filled from the brief (now in `docs/legacy/brief.md`).
- Spike 001 Kit surface closed: claim store settled (DEC-08), the DEC-06 kit changes split into two kit releases (DEC-09), server session rules (DEC-10) and bundle contents (DEC-11) decided; FR-KIT-01 and PLAN.md updated to match.
- Spike 002 Language and SDK: TypeScript with the official MCP SDK v2 (DEC-12); shipped on npm as `jsdd-mcp` with the pinned kit verified by a release tarball sha256 (DEC-13). PLAN.md and BACKLOG.md updated to match.
- Spike 002 Language and SDK closed: follow-ups placed on PLAN.md and BACKLOG.md; CLAUDE.md names the chosen stack.
- Kit requests: CLAUDE.md boundary rule 3 now says to open one Kit request issue per need in the kit repository and link it from the plan.
- Kit needs filed as kit requests JoDi-SDD/JoDi-SDD#42–#53. PLAN.md links them instead of describing kit releases, and DEC-09 is reworded so release grouping is the kit's call.
- Docs describe the pinned-kit convention directly instead of pointing at another product.
- Spike 003 Client support: test clients settled (DEC-15: Inspector and Codex for Milestone 1; Claude Code, VS Code Copilot and Codex for v1), client testing (DEC-16), behaviour without Skills or Elicitation (DEC-17), Task mode deferred (DEC-18), enterprise admin support (DEC-19). Success criterion 2, FR-WORK-05, FR-SPEC-02 and FR-LONG-01 amended; FR-DIST added.
- Kit pinned at v0.12.2 in `kit-pin.json` (tag, release tarball and its sha256, DEC-13). It delivers kit requests JoDi-SDD/JoDi-SDD#42–#53; PLAN.md ticks both kit items.
- Spec 004: npm package layout, build (`npm run build` fetches the pinned kit and checks its sha256), test command (`npm test`), an empty stdio server answering 2025-era and 2026-07-28 clients, and CI on macOS, Linux, and Windows with Git Bash across Node 22, 24, and 26, with packaging and skill-verifier checks. ND-04 settled as DEC-14: the only supported kit version is the one in `kit-pin.json`.
- Spec 005 Server skeleton, bundled kit, and startup version check drafted (FR-KIT-01, FR-KIT-02). PLAN.md: the skills verifier moves to the skills item, and the Milestone 1 client checks become their own item.
- Startup check (spec 005): the server uses only the kit bundled in its package, and refuses to start, with a clear message, when the kit is incomplete, `bash` is missing, `bin/jsdd` fails, or the kit version is not the pinned one. CI runs MCP Inspector on Linux, macOS and Windows: strict tool list on both protocol eras, and a form elicitation round trip on a 2025-11-25 connection.
- Spec 005 closed: FR-KIT-01 and FR-KIT-02 done, recorded in `docs/capabilities/kit.md`. Test helpers now remove the temp folders the startup and kit tests create.
- Spec 006 Skills served from the bundled kit drafted (FR-SKL-01 to 03, NFR-SEC-01).
- Skills (spec 006): the server serves the bundled kit's skills over the Skills extension on both protocol eras, at `skill://jsdd/<skill>/<path>`, with SHA-256 digests, and lists each `SKILL.md` in `resources/list`. Requests outside the skills are refused. A bundled skill that can't be served stops the server at startup with a message naming it. The Inspector gate now also runs the skill verifier on both eras against the real server, replacing spec 004's fixture skill server and its CI job.
- Skills (spec 006, verify round 1): the server also refuses to start when a bundled skill folder has no `SKILL.md`, or when there are no skills at all. Before, it started without them.
- Spec 006 closed: FR-SKL-01 to 03 and NFR-SEC-01 done, recorded in `docs/capabilities/skl.md` and `docs/capabilities/nfr-sec.md`.
- CI runs fewer jobs: the tests run on Linux with Node 22, 24 and 26, on Windows with 22 and 26, and on macOS with 26. macOS runs every check in one job instead of five, because its runners are scarce and a job that never gets one blocked merging.
- Kit pinned at v0.13.5, up from v0.12.2. The bundled `bin/jsdd` now checks spec frontmatter: `status --json` says whether each spec is valid, `next --json` lists invalid ones, and claiming an invalid spec is refused. Specs 001 to 003 have their `refs` on one line, as that check requires.
- Spec 007 Status and coverage tools drafted (FR-STAT-01 to 03). FR-STAT-03 is new: the server works on the project in the folder it is started in, or in the one its launch configuration names.
- Spec 007 planned (6 tasks). DEC-20: the `JSDD_MCP_PROJECT` environment variable names the project folder.
- Tools (spec 007): `get_status` returns the project's spec board and `get_coverage` its requirement coverage, with the kit's four filters, both as the bundled `bin/jsdd` reports them. Next-step texts that name a slash command are left out; the neutral skill and spec stay. The server works on the folder it is started in, or on the one in `JSDD_MCP_PROJECT`. The Inspector gate calls both tools on both protocol eras.
- Spec 007 closed: FR-STAT-01 to 03 done, recorded in `docs/capabilities/stat.md`. Variables that would point the kit or git at another project (such as `SDD_ROOT`, `SDD_REQUIREMENTS` or `GIT_DIR`) are ignored by the tools.
- Spec 008 Atomic claims and enforced ticking drafted (FR-WORK-01 to 03, FR-WORK-07, NFR-STATE-01). FR-WORK-07 is new, split from FR-WORK-05: `release_claim` releases the caller's own task claims now, and taking over another session's claim stays after the MVP.
- Spec 008 planned (10 tasks). DEC-21: the server never stops a kit command that changes claims; it stops only a running check, after `JSDD_MCP_CHECK_TIMEOUT_SECONDS` (10 minutes by default) or when the client cancels.
- Tools (spec 008): `claim_task`, `tick_task` and `release_claim`. The bundled `bin/jsdd` decides, and a refusal returns its reason and data. A task is ticked only when its own check passes; a manual check needs a person. A check over the time limit, or whose call is cancelled, is stopped with everything it started. No refusal shows how to force a release, tick without a check, or accept a changed check. The Inspector gate drives all three on both protocol eras.
- Spec 008 verified, round 1: four gaps, planned as amendment A1 (T11 to T14).
