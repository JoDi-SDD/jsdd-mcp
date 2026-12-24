# 006 · Plan: Skills served from the bundled kit

## Approach

The SDK's Skills extension does almost all of this. `loadSkills(<kit>/skills, { prefix: 'jsdd', strict: true })` builds a catalog from the bundled folder. Attaching it to the server:

- declares the extension on both eras;
- serves `skills/list`, `skills/get`, `resources/read` and `resources/directory/read` with SHA-256 digests and sizes;
- lists each `SKILL.md` in `resources/list`;
- refuses anything outside the catalog.

A new module, `src/skills.ts`, loads the catalog at startup, right after the kit check from spec 005. Loading is strict, so any skill problem throws, and the server exits with code 1 and one clear message (R7). Tests drive the real built server with the SDK's own `SkillsClient`, which checks every digest on read. The Inspector gate gains the skill verifier on both eras against the real server, and spec 004's fixture skill server and its CI job go away.

## Constitution check

| Article | How the plan complies |
| --- | --- |
| P1 One rule source | Serving skills checks no SDD rule. |
| P2 Pinned public kit | Only the bundled kit's `skills/` folder is read, found through `kitRoot()` from spec 005, so never a kit elsewhere. |
| P3 Stateless processes | The catalog is rebuilt from the bundle on every start. Nothing a later session needs is held in memory. |
| P4 Client-neutral | Skills are served byte for byte (the catalog checks every read against its digest). No code or message names a client. |
| 1 Happy path first | No reload, no prompts fallback, no `jsdd://` resources. |
| 2 Tests prove ACs | Every AC maps to a test or the CI gate (Test strategy). |
| 3 Small increments | 5 tasks. |
| 4 Specs are living | Planning found that the extension also serves `resources/directory/read`. The spec now names it in R5, AC-5 and Scope (changelog line), and D4 keeps it. |
| 5 Decisions written down | Decisions table below. None settles an ND. |
| 6 Verify current docs | SDK 2.5.0, read from its shipped `.d.ts` (`ext/skills`) and tried locally on 2026-12-15 against the bundled kit, on both eras. Inspector 2.19.0 as in spec 005. See Design "What the SDK does". |
| Single kit adapter | Unchanged: `src/skills.ts` reads files and never runs `bin/jsdd`. It takes the kit folder from `kit.ts`. |

## Design

### What the SDK does (tried 2026-12-15)

A scratch server with `loadSkills('kit/skills', { prefix: 'jsdd', strict: true })` attached, probed with `SkillsClient` on a 2025-era connection and on 2026-07-28, gave:

- **Capabilities, both eras:** `resources` and `extensions["io.modelcontextprotocol/skills"]` (with `directoryRead`).
- **Skill list:** 9 skills, URIs `skill://jsdd/<skill>/SKILL.md`, each with its `SKILL.md` frontmatter (`name`, `description`). Each entry lists every file with a `sha256:` digest and size, for example `verify/SKILL.md` and `verify/references/sdd-reviewer.md`.
- **Reads:** `SkillsClient.read` of a reference file was verified against its digest.
- **`resources/list`:** exactly the nine `SKILL.md` URIs.
- **Refused with "Resource not found":** `skill://jsdd/verify/../../bin/jsdd` (normalized to `skill://jsdd/bin/jsdd`, which is not served), the `%2e%2e` form, a `%5c` backslash form, an unknown skill, an unknown file, `file:///etc/passwd`, and `skill://jsdd//etc/passwd`.
- **Strict loading** throws on a symlink inside a skill (`verify/references/leak.md: symlinks and other special files are not followed …`) and on a `SKILL.md` with no `name` (`plan/SKILL.md: SKILL.md frontmatter must contain string "name" and "description"`).

### Skills module (`src/skills.ts`)

```ts
export async function loadBundledSkills(kit: string): Promise<{ ok: true; catalog: SkillCatalog } | { ok: false; message: string }>
```

- Calls `loadSkills(join(kit, 'skills'), { prefix: 'jsdd', strict: true, onWarning })`. `onWarning` writes to stderr, never stdout (R7 of spec 005).
- On a throw, returns `jsdd-mcp: a bundled skill can't be served: <the SDK's message>. Reinstall jsdd-mcp, or rebuild it with npm run build.` The SDK's message names the skill's file and the problem (R7).
- After loading, compares the folders in `<kit>/skills` with `catalog.entries`, and returns the same kind of failure when a folder isn't served or there are no skills at all (changed in A1).

### Server entry (`src/server.ts`)

After `checkKit()` passes, `await loadBundledSkills(kitRoot())`. On failure, write the message to stderr and set `process.exitCode = 1` without serving (same pattern as 005). On success:

```ts
serveStdio(() => { const server = new McpServer({ name, version }); catalog.attach(server); return server; });
```

One catalog serves every server instance. `attach` runs before connecting, as the SDK requires.

### Tests

| File | What it proves |
| --- | --- |
| `test/skills.test.ts` | Against `dist/server.js`, on a 2025-era revision and on 2026-07-28, using `SkillsClient`. The extension is declared (AC-1). `list()` has one entry per folder in `kit/skills`, with `name` and `description` equal to each `SKILL.md`'s frontmatter (AC-2). Each entry's files are exactly the files on disk, and each digest and size is the sha256 and length of the bundled file, computed in the test (AC-3). `read()` of every listed file returns bytes equal to the bundled file (AC-4). Every URI starts with `skill://jsdd/<skill>/` (AC-9). The frontmatter on disk is read with a plain `key: value` line parse (no YAML dependency; none of the bundled skills uses a block-scalar description), and digests are compared after removing their `sha256:` prefix. `resources/list` is exactly the nine `SKILL.md` URIs (AC-10). A plain `Client` that declares no extension connects and gets `tools/list` (AC-7). |
| `test/skills-security.test.ts` | Against `dist/server.js`, both eras. Each of these is refused through `resources/read`, `skills/get` and `resources/directory/read`: unknown skill, unknown file, `../` to `bin/jsdd`, `%2e%2e%2f`, `..%5c`, an absolute `file://` path, and `skill://jsdd//etc/passwd`. Each is sent as a raw request (`client.request` with the literal URI string), so no client helper normalizes `..` or `%2e%2e` before the server sees it. Each must come back as a JSON-RPC error with no result (AC-5's "no bytes"). As a second guard, the error text must contain none of the distinctive lines of `bin/jsdd` and `kit-pin.json`: trimmed, non-empty, and at least 12 characters, so short lines like `fi` or `}` don't match by chance. |
| `test/skills-startup.test.ts` | On a package copy (spec 005's helper, cleaned up with `after(cleanup)`). Two cases: a file symlink to `kit-pin.json` inside `kit/skills/verify/references/`, and `plan/SKILL.md` with its `name:` line removed. Each must exit 1 with empty stdout, and stderr must name the skill's path and say it can't be served (AC-6, AC-8). Neither case is ever skipped (see Risks). |

`test/package-copy.test.ts` gains `skills-startup.test.ts` in its child-run list, so the new file is also proven to leave its temp folder empty.

### Inspector gate (R10)

`scripts/inspector-gate.mjs` runs, per era, `tools/list --strict` (as now) and then `skills/list --verify --require-digests`, both against the built server. A failure names the era and the method. Tried 2026-12-15: the verifier passes on `modern` against spec 004's fixture, and exits 1 (`skills_unsupported`) against `fixtures/no-elicit-server.ts`, which serves no Skills extension.

`test/inspector.check.ts` keeps its non-server case (fails on `tools/list`) and gains a case that reaches the skills step: the gate against `fixtures/no-elicit-server.ts` passes `tools/list` and must fail, with stderr naming the legacy era and `skills/list`.

Spec 004's stand-in is retired: `fixtures/skills-server.ts`, `scripts/verify-skills.mjs`, the `verify:skills` npm script, and the `skills` CI job, with `ci-ok` no longer needing it. The README's check list follows.

## Requirement coverage

| Requirement | Covered by |
| --- | --- |
| R1 | `catalog.attach(server)` in `src/server.ts` (the SDK declares the extension on both eras) |
| R2 | `loadSkills` over `<kit>/skills` |
| R3 | The catalog's entries (sha256 and size from the bundled bytes) |
| R4 | The catalog's reads (checked against the entry) |
| R5 | The catalog serves only its own entries' URIs; `nodeSkillFiles` refuses `..` and non-regular files |
| R6 | Nothing gates connecting on the extension; clients without it get the server as before |
| R7 | `strict: true`; `loadBundledSkills` failure message; exit 1 before serving |
| R8 | `prefix: 'jsdd'` |
| R9 | The catalog's `resources/list` (each `SKILL.md` only) |
| R10 | `scripts/inspector-gate.mjs` skills step; `inspector` CI job |

## Decisions

| # | Decision | Alternatives | Why |
| --- | --- | --- | --- |
| D1 | Use the SDK's `loadSkills` catalog, attached as is | a custom `SkillSource`; hand-written handlers | The catalog already gives the digests, path checks, prefix and `resources/list` the spec asks for, all tried locally. Hand-written handlers would duplicate security-sensitive code. |
| D2 | `strict: true` | default (skip a bad skill with a warning) | The owner chose refusing to start (spec Q1). Strict turns every skill problem, including size limits, into an error. |
| D3 | Load the catalog once at startup, before serving | per connection; lazily on first request | One stdio process serves one session. A bad skill must stop the start (R7), so the load has to happen before any request. |
| D4 | Keep the extension's `resources/directory/read` and cover it with R5's tests | turn it off with a custom source | It only lists files inside a skill, which `skills/get` already shows. Turning it off would need D1's alternative. The security tests send the same traversal URIs to it. |
| D5 | Retire spec 004's fixture skill server and `skills` job | keep both | The real server now runs the same verifier on both eras, so the fixture proves nothing more. |

## Test strategy

| Acceptance criterion | Verified by (unit, integration, e2e, manual) |
| --- | --- |
| AC-1 | integration: `test/skills.test.ts` capabilities on both eras |
| AC-2 | integration: `test/skills.test.ts` list against the folders and frontmatter on disk |
| AC-3 | integration: `test/skills.test.ts` entry files, digests and sizes against the bundled bytes |
| AC-4 | integration: `test/skills.test.ts` every file read and compared byte for byte |
| AC-5 | integration: `test/skills-security.test.ts`, seven URIs × three methods × two eras |
| AC-6 | integration: `test/skills-startup.test.ts` symlink case |
| AC-7 | integration: `test/skills.test.ts` plain client lists tools |
| AC-8 | integration: `test/skills-startup.test.ts` nameless `SKILL.md` case |
| AC-9 | integration: `test/skills.test.ts` URI prefix |
| AC-10 | integration: `test/skills.test.ts` `resources/list` |
| AC-11 | e2e: `npm run gate:inspector` in the `inspector` job on all three OSes; failure paths in `test/inspector.check.ts`: a non-server target, and a server without the Skills extension that fails on `skills/list` |

## Risks and unknowns

- **File symlinks on Windows** need Developer Mode or admin rights. GitHub's Windows runners run as admin, so the symlink case runs there and is never skipped: `test/package-copy.test.ts` requires `ℹ skipped 0` for this file. If `EPERM` fails it on the Windows runner, that is a gap for verify, not a silent skip.
- **`skills.attach` is experimental** (SDK 2.5.0). The exact pin keeps it stable until a deliberate bump. The tests and the Inspector gate catch a change in behavior.
- **The SDK's error wording** ("(skill skipped)") reads oddly under strict. The message is wrapped with the server's own text, and the tests assert the skill's path and "can't be served", not the SDK's exact words.

## Deviations

| Task | What changed | Why |
| --- | --- | --- |
| T1 | The startup message drops the SDK's "(skill skipped)" note. | Under strict loading no skill is skipped; the note would contradict the refusal to start (plan Risks). |
| A1/G4 | AC-7's test calls `listTools()`, but the client answers it with an empty list without asking the server, because the server declares no tools yet. The test proves the connection with `resources/list`, which does reach the server. | The plan's "gets `tools/list`" can't be observed until the server has tools. The next Phase 1 spec adds them. |

## Amendments

### A1 · Verify round 1 (2026-12-24)

Source: verify-report.md round 1, approved by JoDi27, 2026-12-24.

| Gap | Action | Became |
| --- | --- | --- |
| G1 | Fix the code (option a): refuse to start when a skill folder isn't served | T6 |
| G2 | Fix the docs: README startup check and status note | T8 |
| G3 | Fix the test: a directory read that succeeds, and a literal backslash | T7 |
| G4 | Record a Deviation (option a) | Deviations row A1/G4 |

#### Decisions

| # | Decision | Alternatives | Why |
| --- | --- | --- | --- |
| A1-1 | G1: fix the code (a) | narrow R7 (b) | Chosen by JoDi27. The spec says a broken install is never half-served. |
| A1-2 | Compare the folders on disk with the loaded catalog | a fixed list of skill names; treating every SDK warning as an error | A fixed list would need an edit at each pin bump. The SDK gives no warning at all for a folder without `SKILL.md`, so warnings can't catch it. |
| A1-3 | `check-docs.mjs` requires the startup message in the README and rejects the two outdated phrases | a manual check | A command can prove it, and it fails on today's README. |
| A1-4 | G4: Deviation (a) | send a raw `tools/list` (b) | Chosen by JoDi27. |

#### Design

`strict: true` (D2) turns the problems the SDK reports into errors, but the SDK 2.5.0 only sees a folder as a skill when it holds a `SKILL.md`. A folder without one is ignored silently, and an empty `skills/` only gives a warning (read in its source and reproduced on 2026-12-24).

In `loadBundledSkills`, after `loadSkills` succeeds:

1. List the folders directly in `<kit>/skills`, leaving out names that start with `.`, which the SDK skips too. Plain files there are ignored.
2. A folder is served when `catalog.entries` has the URI `skill://jsdd/<folder>/SKILL.md`, with the folder name percent-encoded (`encodeURIComponent`), as the SDK encodes it.
3. If any folder isn't served, fail with the reason `<folder>: no SKILL.md is served from this folder`, listing every such folder. If there are no entries at all and no such folder, the reason is `no skills found in the bundled kit`.

Both use the existing message: `jsdd-mcp: a bundled skill can't be served: <reason>. Reinstall jsdd-mcp, or rebuild it with npm run build.` The clean-up of the SDK's text also removes "(skipped)", which it uses for a symlink directly under `skills/`.

#### Constitution check

| Article | How the amendment complies |
| --- | --- |
| P2 Pinned public kit | Only the names in the bundled `skills/` folder are read. |
| P4 Client-neutral | Skills are still served unchanged, and no message names a client. |
| 1 Happy path first | A folder comparison only, with no manifest of expected skills. |
| 6 Verify current docs | SDK 2.5.0 `SkillCatalog.entries`, read from its shipped types on 2026-12-24. |

#### Test strategy

| Acceptance criterion | Verified by |
| --- | --- |
| AC-6, AC-8 (R7) | `test/skills-startup.test.ts`: the existing cases, plus a deleted, a renamed, and no `SKILL.md` at all, and a symlink directly under `skills/`. The new cases prove R7; no AC names them |
| AC-5 (R5) | `test/skills-security.test.ts`: a directory read that succeeds, and a literal backslash refused, on both eras |
| (G2) | `npm run check:docs` |

#### Risks

- **A whole skill folder deleted** still isn't noticed: nothing in the bundle lists which skills should be there. An empty or missing `skills/` is caught.
- **A pin bump that adds a non-skill folder** under `skills/` would stop startup. The startup tests catch it in the bump's own pull request.
