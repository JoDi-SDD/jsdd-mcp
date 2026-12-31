# Status and coverage (FR-STAT)

> How this area of the product works now. `docs/requirements.md` lists its rows in one line each; this document holds the detail. `/jsdd:verify` keeps it current: when a spec or baseline closes, its Capability changes are merged here. Edit it only through a spec.

## FR-STAT-01 · `get_status` returns the project's spec board as `bin/jsdd` reports it.

Last changed: 007 (2026-12-31)

- When a client calls `get_status`, the server shall return the project's spec board as the bundled `bin/jsdd` reports it at that moment, changing nothing but the next-step text named below.
- The server shall report claims from the point of view of its own session, so that a claim held by any other session is never shown as the caller's.
- Where the kit's next-step text for a spec names a client's slash command, the server shall leave that text out and return the kit's neutral skill and spec for that step; it shall return every other next-step text as the kit gives it. Text a person wrote into a spec, such as why it is parked, is returned as it is.
- If `bin/jsdd` fails, doesn't answer in time, or gives an answer that can't be read, then the tool shall return an error with the kit's message or the end of its error output, and the server shall keep answering later requests.
- The tool shall change no project file and no claim, and shall be declared to clients as read-only.
- The server shall return the result as structured data and as text holding the same data.

**Proven by:** AC-1 to AC-4: `test/status.test.ts`; AC-10 to AC-12: `test/tools.test.ts` and `test/kit.test.ts`, on both eras; AC-13: `npm run gate:inspector` in the `inspector` CI job.

## FR-STAT-02 · `get_coverage` returns requirement coverage as `bin/jsdd coverage` computes it.

Last changed: 007 (2026-12-31)

- When a client calls `get_coverage` without filters, the server shall return the coverage of every requirement, and the summary per priority, as the bundled `bin/jsdd` computes them.
- When a client calls `get_coverage` with any combination of requirement IDs or groups, a phase, a priority, and only requirements without a spec, the server shall return what the bundled `bin/jsdd` returns for the same filters, including its scope and warnings.
- If a filter value has a form the kit doesn't define (a priority other than M, S, C or W, a phase that isn't a whole number, or an ID or group that isn't written like one), then the server shall refuse the call with an error naming the filter, without running `bin/jsdd`.
- If `bin/jsdd` fails, doesn't answer in time, or gives an answer that can't be read, then the tool shall return an error with the kit's message or the end of its error output, and the server shall keep answering later requests.
- The tool shall change no project file and no claim, and shall be declared to clients as read-only.
- The server shall return the result as structured data and as text holding the same data.

**Proven by:** AC-5 to AC-7: `test/coverage.test.ts`; AC-10 to AC-12: `test/tools.test.ts` and `test/kit.test.ts`, on both eras; AC-13: `npm run gate:inspector` in the `inspector` CI job.

## FR-STAT-03 · The server works on the project in the folder it is started in, or in the folder its launch configuration names, as the kit finds it from there (inside a git repository, the one at its root).

Last changed: 007 (2026-12-31)

- Where the launch configuration names a project folder, the server shall work on the project in that folder; otherwise it shall work on the project in the folder it was started in. The project is the one the kit finds from that folder: inside a git repository, the one at the repository's root. No other setting in the server's environment shall point it at another project.
- If the project folder doesn't exist, or has no kit project, then the server shall still start, and each tool that reads the project shall return an error that names the folder and the problem.

**Proven by:** AC-8, AC-9: `test/tools.test.ts` on both eras; `test/kit.test.ts` (no redirecting variable reaches the kit).

## History

| Date | Spec | Row | Change |
| --- | --- | --- | --- |
| 2026-12-31 | 007 | FR-STAT-01 | adds |
| 2026-12-31 | 007 | FR-STAT-02 | adds |
| 2026-12-31 | 007 | FR-STAT-03 | adds |
