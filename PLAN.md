# Plan

Phased plan toward the first version described in [docs/intent.md](docs/intent.md). Open questions and spikes live in [BACKLOG.md](BACKLOG.md); settled choices live in [docs/decisions.md](docs/decisions.md).

Each checklist item is delivered through one or more specs in `specs/` (see [specs/README.md](specs/README.md)); `specs/STATUS.md` shows progress. A spec's `refs` quote the item it delivers and the requirement IDs from [docs/requirements.md](docs/requirements.md) it covers.

Items end with the requirements they cover after a `·`: a group such as `FR-AUTH` means every requirement in it, and a full ID means only that one. `jsdd coverage --phase 1 --priority M --missing` lists the Phase 1 Musts that still need a spec.

| Phase | Goal | Status |
| --- | --- | --- |
| 0. Spikes and foundations | Settle the unknowns that can change the design, and stand up an empty but deployed skeleton | In progress |
| 1. MVP | The first version | In progress |
| 2+. Later | Work through `BACKLOG.md` "Next", in priority order | Not started |

## Phase 0: Spikes and foundations

### Spikes

Each is a spike spec run with `/jsdd:spike`; their goal questions are in `BACKLOG.md` "Spikes".

- [x] **Kit surface** · ND-06 · [001](specs/001-kit-surface/spec.md)
- [x] **Language and SDK** · ND-01, ND-03 · [002](specs/002-language-and-sdk/spec.md)
- [x] **Client support** · ND-02 · [003](specs/003-client-support/spec.md)

### Foundations

Each item becomes a feature spec (`/jsdd:specify`), split if it takes more than a few days.

- [x] Kit machine output: the kit requests below are delivered in a kit release, and that release is pinned here (DEC-09). Delivered by kit v0.12.2, pinned in `kit-pin.json`. How the kit groups and releases them is the kit's call.
  - [#42](https://github.com/JoDi-SDD/JoDi-SDD/issues/42) Report the kit version from a bundle: `jsdd version --json`
  - [#43](https://github.com/JoDi-SDD/JoDi-SDD/issues/43) Attach a bundle tarball to each release (DEC-13)
  - [#44](https://github.com/JoDi-SDD/JoDi-SDD/issues/44) `jsdd coverage --json`
  - [#45](https://github.com/JoDi-SDD/JoDi-SDD/issues/45) JSON for `claim`, `release` and `claims`
  - [#46](https://github.com/JoDi-SDD/JoDi-SDD/issues/46) `jsdd done --json` with a capped output tail
  - [#47](https://github.com/JoDi-SDD/JoDi-SDD/issues/47) More fields in `status --json` and `next --json`
  - [#48](https://github.com/JoDi-SDD/JoDi-SDD/issues/48) Make spec claims and task claims mutually exclusive
  - [#49](https://github.com/JoDi-SDD/JoDi-SDD/issues/49) `jsdd template <name>`
  - [#50](https://github.com/JoDi-SDD/JoDi-SDD/issues/50) State what `bin/jsdd` needs at runtime
- [x] Kit client-neutral skills: the kit requests below are delivered and pinned here (DEC-09). Delivered by kit v0.12.2, pinned in `kit-pin.json`. Needed before Phase 1's skills item, not before Phase 0 exits.
  - [#51](https://github.com/JoDi-SDD/JoDi-SDD/issues/51) Ship helper-agent prompts inside `skills/`
  - [#52](https://github.com/JoDi-SDD/JoDi-SDD/issues/52) Make every skill pass the Agent Skills validator
  - [#53](https://github.com/JoDi-SDD/JoDi-SDD/issues/53) Client-neutral wording in skill text
- [x] Repository layout, build, test command, and CI (TypeScript, DEC-12; npm package with the pinned kit, DEC-13). · NFR-PORT-01 · [004](specs/004-repository-layout-build-test-command-and-ci/spec.md)
  - Windows with Git Bash: a Windows CI job here, required to merge from the start (spec 004, ahead of specs/002-language-and-sdk Q10's "before 1.0").
  - Checks to include: `npm pack` with the bundled kit, installed, still runs `bash <bundle>/bin/jsdd version --json`; a minimal `loadSkills` server on the bundled `skills/` passes MCP Inspector's skill verifier.

### Exit criteria

- All three spikes are closed.
- The kit machine output requests (#42–#50) are delivered, and a release with them is pinned here.
- An empty server builds, passes its test command in CI, and starts against the pinned kit.

## Phase 1: MVP

Milestone 1: prove the enforcement idea. Tested with MCP Inspector and Codex CLI (DEC-15).

Milestone 1 client checks (specs/003-client-support, DEC-16):

- An `mcpdo` script for a form and a URL elicitation round trip, run in CI.
- Codex interactive: form elicitation surfaces with the default `on-request` policy and with `mcp_elicitations=true`; URL mode tried.
- Codex `codex exec` with `default_tools_approval_mode="auto"`: status, claim and tick work, and an elicitation is recorded as declined or cancelled; decides whether a headless Codex run can join CI.

- [x] Server skeleton, bundled kit, and startup version check. · FR-KIT · [005](specs/005-server-skeleton-bundled-kit-and-startup-version/spec.md)
  - Inspector CI gate on both protocol eras (`legacy` and `modern`): `tools/list --strict` against the skeleton server; and a 2025-11-25 client still gets elicitation through the SDK shim (Inspector in `legacy` era, on a fixture server) (specs/003-client-support, DEC-16).
- [x] Skills served from the bundled kit (kit requests #51–#53, delivered in the pinned kit). · FR-SKL, NFR-SEC-01 · [006](specs/006-skills-served-from-the-bundled-kit/spec.md)
  - Adds `skills/list --verify --require-digests` on both eras to the Inspector gate from spec 005.
- [x] Status and coverage tools. · FR-STAT · [007](specs/007-status-and-coverage-tools/spec.md)
- [ ] Atomic claims and enforced ticking. · FR-WORK-01, FR-WORK-02, FR-WORK-03, FR-WORK-07, NFR-STATE-01 · [008](specs/008-atomic-claims-and-enforced-ticking/spec.md)
- [ ] Milestone 1 client checks: the three checks listed above, once the status, claim and tick tools exist.
