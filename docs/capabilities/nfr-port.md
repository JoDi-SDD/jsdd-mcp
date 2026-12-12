# Portability (NFR-PORT)

> How this area of the product works now. `docs/requirements.md` lists its rows in one line each; this document holds the detail. `/jsdd:verify` keeps it current: when a spec or baseline closes, its Capability changes are merged here. Edit it only through a spec.

## NFR-PORT-01 · The server runs on macOS, Linux, and Windows with Git Bash.

Last changed: 004 (2026-12-12)

- When a pull request is opened or updated, CI shall run the build and the test command on macOS, Linux, and Windows with Git Bash, and a pull request shall merge only when every one of these jobs passes.

**Proven by:** AC-5: CI workflow `.github/workflows/ci.yml` (`test` on ubuntu, macos, windows × Node 22, 24, 26; `package` on all three; aggregate `ci-ok`), green in run 49037935701; ruleset 29382608 on `main` requires `ci-ok`.

## History

| Date | Spec | Row | Change |
| --- | --- | --- | --- |
| 2026-12-12 | 004 | NFR-PORT-01 | adds |
