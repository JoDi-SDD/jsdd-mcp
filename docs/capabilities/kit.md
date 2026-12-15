# Kit pin and startup (FR-KIT)

> How this area of the product works now. `docs/requirements.md` lists its rows in one line each; this document holds the detail. `/jsdd:verify` keeps it current: when a spec or baseline closes, its Capability changes are merged here. Edit it only through a spec.

## FR-KIT-01 · The server package bundles the pinned kit release's `skills/`, `bin/jsdd`, `templates/`, and `starters/`.

Last changed: 005 (2026-12-13)

- The server shall use the kit bundled in its own installed package (`skills/`, `bin/jsdd`, `templates/`, `starters/`) and no other copy of the kit on the machine.

**Proven by:** AC-1: `test/kit-startup.test.ts` "starts with the bundled kit, ignoring a decoy kit in the working folder and on PATH"; `npm run check:package` decoy step on the installed package, in the `package` job on macOS, Linux and Windows.

## FR-KIT-02 · At startup the server reads the kit version from `bin/jsdd --json` and refuses to start, with a clear message, when it is outside the supported range.

Last changed: 005 (2026-12-13)

- When the server starts, the server shall get the bundled kit's version from the bundled `bin/jsdd` in its machine-readable form, before it answers any client request.
- If the bundled kit's version is not the pinned version, then the server shall exit with a non-zero code without answering any request, and write a message naming both versions and saying the install should be reinstalled or rebuilt.
- If any of the four bundled kit folders or files is missing, then the server shall exit with a non-zero code without answering any request, and write a message naming what is missing.
- If no `bash` can be found to run the bundled `bin/jsdd`, then the server shall exit with a non-zero code without answering any request, and write a message saying `bash` is required (Git Bash on Windows).
- If the bundled `bin/jsdd` fails, or its output gives no readable version, then the server shall exit with a non-zero code without answering any request, and write a message that includes the end of its error output.

**Proven by:** AC-3 to AC-6: `test/kit-startup.test.ts` (version mismatch with `initialize` and `server/discover`, each bundle item missing, no bash, failing and versionless `bin/jsdd`) and `test/kit.test.ts` (`missingBundleItems`, `findBash`, `evaluateKit`), on macOS, Linux and Windows × Node 22, 24, 26.

## History

| Date | Spec | Row | Change |
| --- | --- | --- | --- |
| 2026-12-13 | 005 | FR-KIT-01 | adds |
| 2026-12-13 | 005 | FR-KIT-02 | adds |
