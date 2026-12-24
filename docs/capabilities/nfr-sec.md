# Security (NFR-SEC)

> How this area of the product works now. `docs/requirements.md` lists its rows in one line each; this document holds the detail. `/jsdd:verify` keeps it current: when a spec or baseline closes, its Capability changes are merged here. Edit it only through a spec.

## NFR-SEC-01 · `resources/read` and `skills/*` reject any URI that resolves outside the allowed paths.

Last changed: 006 (2026-12-24)

- If a `skills/get`, `resources/read` or `resources/directory/read` request names a skill or file that is not part of a bundled skill, including a URI with `..` segments (plain or percent-encoded), an absolute path, a backslash path, or a symlink, then the server shall refuse the request with an error and return no bytes.

**Proven by:** AC-5: `test/skills-security.test.ts`, 8 URIs × 3 methods on both eras; AC-6: `test/skills-startup.test.ts` symlink case.

## History

| Date | Spec | Row | Change |
| --- | --- | --- | --- |
| 2026-12-24 | 006 | NFR-SEC-01 | adds |
