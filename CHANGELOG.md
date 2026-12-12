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
- Kit pinned at v0.12.2 in `kit-pin.json` (tag, release tarball and its sha256, DEC-13). It delivers kit requests JoDi-SDD/JoDi-SDD#42–#53; PLAN.md ticks both kit items.
- Spec 004: npm package layout, build (`npm run build` fetches the pinned kit and checks its sha256), test command (`npm test`), an empty stdio server answering 2025-era and 2026-07-28 clients, and CI on macOS, Linux, and Windows with Git Bash across Node 22, 24, and 26, with packaging and skill-verifier checks. ND-04 settled as DEC-14: the only supported kit version is the one in `kit-pin.json`.
