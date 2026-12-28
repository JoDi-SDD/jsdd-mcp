# Skills (FR-SKL)

> How this area of the product works now. `docs/requirements.md` lists its rows in one line each; this document holds the detail. `/jsdd:verify` keeps it current: when a spec or baseline closes, its Capability changes are merged here. Edit it only through a spec.

## FR-SKL-01 · The server declares the `io.modelcontextprotocol/skills` extension and implements `skills/list` and `skills/get` for the bundled skills.

Last changed: 006 (2026-12-24)

- The server shall declare the Skills extension to clients on both protocol eras.
- When a client calls `skills/list`, the server shall return one entry for each skill folder in the bundled kit's `skills/`, named and described as in that skill's `SKILL.md`.
- When a client calls `skills/get` for a bundled skill, the server shall return its manifest, listing every file in the skill's folder, with each file's SHA-256 digest and byte size computed from the bytes it serves.
- If a bundled skill can't be served, then the server shall exit with a non-zero code at startup, without answering any request, and write a message naming the skill and the problem. This includes a skill folder with no `SKILL.md`, a symlink, and a `skills/` folder with no skills.

**Proven by:** AC-1 to AC-3: `test/skills.test.ts` on both eras; AC-6, AC-8 and the missing-`SKILL.md` and empty-folder cases: `test/skills-startup.test.ts`; AC-11: `npm run gate:inspector` in the `inspector` CI job.

## FR-SKL-02 · Each skill manifest lists every file with a SHA-256 digest and byte size computed from the bytes served.

Last changed: 006 (2026-12-24)

- When a client calls `skills/get` for a bundled skill, the server shall return its manifest, listing every file in the skill's folder, with each file's SHA-256 digest and byte size computed from the bytes it serves.

**Proven by:** AC-3: `test/skills.test.ts`, digests and sizes recomputed from the bundled files; AC-11: `npm run gate:inspector` (`skills/list --verify --require-digests`).

## FR-SKL-03 · Every file of a bundled skill can be read through `resources/read`.

Last changed: 006 (2026-12-24)

- When a client reads a bundled skill file through `resources/read`, the server shall return the file's bytes exactly as bundled, so they match the manifest's digest and size.
- The server shall serve every skill file at a URI of the form `skill://jsdd/<skill>/<path within the skill>`.
- When a client calls `resources/list`, the server shall list each bundled skill's `SKILL.md`, and no other skill file.

**Proven by:** AC-4, AC-9, AC-10: `test/skills.test.ts` on both eras.

## History

| Date | Spec | Row | Change |
| --- | --- | --- | --- |
| 2026-12-24 | 006 | FR-SKL-01 | adds |
| 2026-12-24 | 006 | FR-SKL-02 | adds |
| 2026-12-24 | 006 | FR-SKL-03 | adds |
