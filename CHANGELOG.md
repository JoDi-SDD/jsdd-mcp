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
- Spike 003 Client support: test clients settled (DEC-14: Inspector and Codex for Milestone 1; Claude Code, VS Code Copilot and Codex for v1), client testing (DEC-15), behaviour without Skills or Elicitation (DEC-16), Task mode deferred (DEC-17), enterprise admin support (DEC-18). Success criterion 2, FR-WORK-05, FR-SPEC-02 and FR-LONG-01 amended; FR-DIST added.
- Kit pinned at v0.12.2 in `kit-pin.json` (tag, release tarball and its sha256, DEC-13). It delivers kit requests JoDi-SDD/JoDi-SDD#42–#53; PLAN.md ticks both kit items.
