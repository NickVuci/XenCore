# B.04.3 — Repository reconciliation, branch cleanup and pre-XenSound audit

Status: **COMPLETE (2026-12-05).** The audit, reconciliation, archival and verification were done automatically. The owner approved the branch cleanup and ran it (§5.4), because this session cannot push tags or delete refs (§5.3).

Audit date 2026-12-05. Audited `master` = `7d8b03c4d940e11a47cb43f511096fe17575406d` (merge of #8). Candidate = this milestone's head on `claude/determined-pascal-wtbu09`. Its executable content is the same as `7d8b03c`, except the corrections in §3.

This document holds deliverables 1–8. Deliverable 9 is in [ROADMAP](ROADMAP.md) and [BRANCHES](BRANCHES.md). The machine-readable branch manifest is [BRANCH_MANIFEST.tsv](BRANCH_MANIFEST.tsv).

## 1. Baseline

| Item | Finding | Evidence |
|---|---|---|
| Authoritative `master` | `7d8b03c`. B.01–B.04 MVP via [#5](https://github.com/NickVuci/XenCore/pull/5) (`27b6842`), docs [#6](https://github.com/NickVuci/XenCore/pull/6), Pages workstation [#8](https://github.com/NickVuci/XenCore/pull/8) | `git log origin/master` |
| Relation to accepted executable | `ff0037e` (B.03.6g) is an ancestor. Since `27b6842` master changed only docs and the Pages workflow. The rebuilt portable HTML is byte-identical to the accepted baseline (§7) | `git diff --stat 27b6842 7d8b03c`: 3 files, workflow + 2 docs |
| Milestone status | B.01, B.02, B.03 accepted (automated); B.04.1 closed; **B.04.2 physical acceptance not performed** | [B.03.6g](B03_6G_INTEGRATED_ACCEPTANCE.md), [B.04.1](B04_1_RELEASE_CANDIDATE_AUDIT.md), [B.04.2](B04_2_MANUAL_ACCEPTANCE.md) |
| Branches | 67 remote heads (§2). No local-only work. The working tree was clean at start | `git ls-remote --heads origin` |
| Tags / releases | None / none | `git ls-remote --tags`; `GET /releases` = `[]` |
| Pull requests | #7 `feature/xen-sound` → `master` **open**; #1–#3, #5, #6, #8 merged | `GET /pulls?state=all` |
| CI on `7d8b03c` | Core [47525304498](https://github.com/NickVuci/XenCore/actions/runs/47525304498) success; Pages [47525304541](https://github.com/NickVuci/XenCore/actions/runs/47525304541) build + deploy success. The other workflows are path-filtered and last ran on `27b6842` (all success) | Actions API |
| Recovery snapshot | Every branch tip is recorded in [BRANCH_MANIFEST.tsv](BRANCH_MANIFEST.tsv) and still exists on origin. The `history/*` archive tags are prepared (§5) | — |
| Agent instructions | No `AGENTS.md` exists. `.github/copilot-instructions.md` was a VS Code scaffolding template ("assume a Hello World project") that contradicted the repository. It now points to the docs index | §6 |

## 2. Branch disposition matrix

`ahead`/`behind` are relative to `master` `7d8b03c`. Ancestry was checked with `git merge-base --is-ancestor`. Where a branch had commits outside master, its content was compared line by line or by function (§2.2).

### 2.1 Fully integrated: 50 branches

Each is a plain ancestor of `master` (0 ahead), so its commits, tests and documents are all in master's history. Each milestone's acceptance record is in `docs/` on master.

`b01-2-continuous-pitch` `78c050b`, `b01-3-audio-foundation` `16b7087`, `b01-4-musical-data-model` `9096a17`, `b01-5-freeform-canvas` `cd25a3d`, `b01-6-root-period` `39aca0c`, `b01-7-integration-release` `2e67442`, `b01-8a-transport-audio` `16531fa`, `b01-8b-editing-integrity` `f3bfa6a`, `b01-8c-canvas-precision` `fc9e58c`, `b01-8d-stable-release` `5ee2a8c`, `b01-9a-selection-workflow` `2cb6a8c`, `b01-9b-layout-navigation` `d283834`, `b01-9c-d-ux-organization` `944d962`, `b01-9e-usability-refinement` `f3bf85b`, `b02-1-xen-rhythm-foundation` `482eb7d`, `b02-3-tempo-mapping` `26070d1`, `b02-4-musical-event-integration` `4ea3004`, `b02-5-rhythmic-editing-scheduling` `83de8c3`, `b02-6a-concurrent-reference-structures` `78885af`, `b02-6b-phase-alignment` `dd510af`, `b02-6c-rhythmic-patterns` `687877d`, `b02-6d-selective-editing-scheduling` `09575c0`, `b02-6e-workstation-integration` `877e534`, `b02-7-integrated-rhythm` `e41f8b5`, `b03-1-pitch-domain-audit` `2c34fc3`, `b03-2a-symbolic-interval-algebra` `55e4c43`, `b03-2b-tuning-reference-models` `808c1c2`, `b03-2c-interval-divisions` `fc86bf3`, `b03-2d-temperament-mapping` `01ac8c4`, `b03-3a-generalized-scales` `31966c2`, `b03-3b-scale-analysis` `c3be6b6`, `b03-3c-mos-realization` `761df1c`, `b03-4a-pitch-reference-collection` `0b21759`, `b03-4b-pitch-projection` `08ce86d`, `b03-4c-canonical-pitch-editing` `5356248`, `b03-4d-workstation-pitch-adapter` `bf6c797`, `b03-5b-anchored-contours` `1c34b9b`, `b03-5d-persistence-proposal` `fba890a`, `b03-5d2-musical-persistence` `7466f0b`, `b03-5d3-atomic-recovery` `412527b`, `b03-5d4-persistence-audit` `283f8cc`, `b03-5e-integrated-audit` `a3cd4a7`, `b03-6-workstation-proposal` `af5a397`, `b03-6a-native-coordinator` `d1014ce`, `b03-6b-canvas-migration` `2922536`, `b03-6c-file-recovery` `c41ca88`, `b03-6f-exact-transformations` `1e2941b`, `claude/gifted-thompson-kif4ek` `2a0811f` (B.04 RC), `release/b04-mvp` `13d885b` (#5 head), `docs/branch-cleanup` `ded055b` (#6 head).

That is 47 milestone branches plus 3 merge/RC branches. Full SHAs are in the manifest. **Disposition: tag, then delete.**

### 2.2 Divergent branches

| Branch | Head | Ahead / behind | Unique content | Classification | Disposition |
|---|---|---|---|---|---|
| `b02-2-rhythm-reference-grids` = `archive/b02-2-rhythm-reference-grids` | `b950154` | 2 / 193 | Touch Save hardening (`3d5f205`, `b950154`): attached Blob anchor, 60 s revocation, `#save{touch-action:manipulation}`, trusted primary `pointerup` with move/target checks, click dedup, real-download test | **Superseded.** Reapplied in B.02.3 and present in master in refactored form: `apps/workstation/app.mjs` `downloadText` (attached anchor, `setTimeout(...revokeObjectURL...,60000)`), `saveTouch`/`skipSaveClick`/`isTrusted` handlers, `style.css` `#save{touch-action:manipulation}`. All 4 added doc lines are verbatim in master. The local Chromium browser run passed the touch export cases | Tag, then delete both |
| `b03-5a-pitch-identity` = `archive/…` | `1182efa` | 1 / 132 | `docs/B03_5A_PITCH_IDENTITY.md` acceptance lines | **Documentation-only divergence**, reconciled: 6/6 added lines verbatim in master | Tag, then delete both |
| `b03-5c-reference-transactions` = `archive/…` | `023c785` | 2 / 123 | B.03.5c acceptance lines | Documentation-only, reconciled: 4/4 verbatim | Tag, then delete both |
| `b03-5d1-symbolic-persistence` = `archive/…` | `6c2d31f` | 1 / 114 | B.03.5d.1 acceptance lines | Documentation-only, reconciled: 3/3 verbatim | Tag, then delete both |
| `b03-6d-tonal-references` = `archive/…` | `7a7b996` | 1 / 44 | B.03.6d final-acceptance paragraph | Documentation-only. 1 of 2 lines differed: the archived wording carried two qualifiers that master's condensed record lacked ("storage-denied v5 and existing file … passed"; benchmark is "computation only, not physical rendering latency"). **Recovered in this milestone**: the paragraph is appended verbatim to [B03_6D](B03_6D_TONAL_REFERENCES.md), marked as recovered | Tag, then delete both |
| `b03-6e-event-identity` = `archive/…` | `5ebdc95` | 1 / 31 | B.03.6e acceptance lines | Documentation-only, reconciled: 3/3 verbatim | Tag, then delete both |
| `claude/friendly-shannon-xni1sc` | `5d700d9` | 7 / 14 | None. It is an **ancestor of `feature/xen-sound`** (`git merge-base --is-ancestor` true) | **Duplicate** | Tag, then delete |
| `feature/xen-sound` | `fb16cf5` | 11 / 2 | B.05.1–B.05.2 XenSound (§8) | **Active development**; PR #7 open | Retain |
| `phase-8a-temperament` | `6493598` | 1 / 232 | Temperament Lab port (§4) | **Unique valuable functionality** | Retain, plus safety tag |
| `master` | `7d8b03c` | — | — | Authoritative | Retain |
| `claude/determined-pascal-wtbu09` | this milestone | — | B.04.3 | Active (this task) | Delete after it merges |

No branch is **Missing correction**, **Incomplete experiment** or **Unresolved**. No branch depends on a retired branch. The only open PR (#7) depends on `feature/xen-sound` and `master` only. Historical PR head branches `phase-1-notations`, `phase-1-ji-oddlimit`, `phase2-mvp-core` and `deploy/workstation-pages` were already deleted and are merged (`refs/pull/{1,2,3,8}/head` are ancestors of master).

## 3. Reconciliation and corrections in this milestone

Each correction is minimal. None changes musical behaviour, the schema or the shipped executable: the rebuilt `public/xen-tune-core.browser.js` and the portable HTML are byte-identical (§7).

| # | Finding | Evidence | Correction |
|---|---|---|---|
| C1 | **Two Xen Transport suites never executed.** `packages/xen-transport/package.json` ran only `tests/transport.test.mjs`. `tests/metronome.test.mjs` (added `4ab0805`, B.02.5) and `tests/collection-metronome.test.mjs` (added `a6c7df0`, B.02.6d) were never referenced by `verify`, CI or docs. Every acceptance record reports "Transport 12" | `grep` over scripts, workflows, docs: no reference. Running them directly: 5/5 pass | Test script now `node --test tests/*.test.mjs`. Transport is now **17/17**. No assertion changed. Earlier records stand as history, with this erratum |
| C2 | **`npm run lint` failed on master** with 4 errors: 2 in generated `dist/` and the bundle, `no-constant-condition` in `src/temperament/mapping.ts`, `prefer-const` in `test/tuningReference.phaseB032b.test.ts`. Lint was not a CI gate | Local `npx eslint .` | Applied **byte-identical** copies of the fixes already on `feature/xen-sound` (`.eslintignore`, one annotation comment, `let`→`const`), so the #7 merge stays conflict-free. The bundle rebuild is byte-identical (esbuild drops the comment). Core CI now runs `npm run lint` |
| C3 | B.03.6d archived acceptance qualifiers missing from master | §2.2 | Recovered verbatim into `docs/B03_6D_TONAL_REFERENCES.md` |
| C4 | Obsolete and contradictory status documents: `docs/ROADMAP.md` said "Phases 0 and 1 are complete"; `docs/PHASES.md` showed Phase 8 "Planned" without the B.03.2d mapping or the phase-8a branch; `WORKSTATION_ARCHITECTURE.md` was headed "B.01.8d" and its table omitted Xen Rhythm; there was no docs index; the Copilot instructions were a template; roadmap headings had broken encoding | File contents at `7d8b03c` | Updated in place (§6). Historical records were not rewritten |

Old `xen-tun-core` links (62 links in 19 historical records) are left unchanged as evidence. GitHub redirects the renamed repository.

## 4. Unique historical functionality inventory

`phase-8a-temperament` `6493598` (2026-11-05). Base `88da68f` ("phase 6"), 232 commits behind master. One commit, 17 files, +2383/−31. At its tip `npm ci`, `tsc --noEmit` and `vitest` pass: **223/223 tests, 47 files** (rerun 2026-12-05).

| phase-8a module / export | Master equivalent | Status |
|---|---|---|
| `temperament/commas.commaBasis` | `temperamentKernelBasis` (B.03.2d, subgroup-general, budgeted) | **Superseded** |
| `tempersOut`, `valTempersOut` | `isTemperedComma` | **Superseded** |
| `createMapping`, `mapMonzo`, `mappingRank` | `createRegularTemperamentMapping`, `mapSubgroupCoordinates`/`mapTemperamentInterval`, `.rank` | **Superseded** (master supports arbitrary rational subgroups, not just prime limits) |
| `linalg.hermiteNormalForm`, `integerNullspace`, `matrixRank`, `dotInteger` | Internal Smith-style `rtDiagonalize` (not exported) | **Overlapping**: master has rank/kernel internally; exported HNF is unique |
| `canonicalMapping`, `mappingsEquivalent` (defactored HNF) | None | **Unique** |
| `patentVal` (any rational equave), `createVal`, `joinVals` (ET joins), `supportingEdos` | None | **Unique** |
| `mappingFromCommas` | `validateTemperamentKernelBasis` validates only, does not construct | **Unique** |
| `catalog`: 47 temperaments with Xen Wiki sources | None | **Unique** (data) |
| `approx/tuning`: WE, CWE, prime least-squares, tuning maps, prime errors, `minGeneratorForm` | None. Master realizes temperaments only through exact user-chosen generators | **Unique** (approximate layer; must stay separated from exact code) |
| `notations/monzo`: `formatMonzo/Val/Mapping`, `parseMonzo/Val` | `src/notations/monzo.ts` is an empty placeholder | **Unique** |
| Architecture guard: exact temperament code may not import approx/eval | Master guard has no temperament-specific rule | Unique test idea |

All of this is outside the approved MVP scope (B.03.2d accepted exact mapping/realization only). **Disposition: retain the branch for deliberate post-MVP integration** (roadmap item P-1). Do not merge it: it predates B.03 and would conflict with `src/index.ts`, the bundle and `mapping.ts`. The recommended path is to port the unique pieces onto the B.03.2d types (`TemperamentSubgroup`, `ExactIntervalValue`), keep `approx/` separate, and re-validate against the branch's 223-test fixtures.

No other branch holds unique functionality. Every MVP focus area in the brief (exact and symbolic intervals, temperament mapping, scales/MOS, contours, rhythm and tempo, root and degree identity, native editing, transactions, persistence, IndexedDB recovery, touch export, browser fixes, audio and transport, precision and limits) is on master. The local verification in §7 exercised each of them.

## 5. Archival, restoration and deletion manifests

### 5.1 Archival manifest

[BRANCH_MANIFEST.tsv](BRANCH_MANIFEST.tsv) lists every branch with its full head SHA, ahead/behind, classification and action. Every branch marked "tag + delete" gets an annotated tag `history/<branch>`. `archive/<x>` and its original `<x>` share one tag `history/<x>`, since they have the same SHA. `phase-8a-temperament` also gets a safety tag. That makes **58 tags for 64 SHAs-by-name**. Tags were chosen over `archive/*` branches because they are immutable and keep the branch list minimal.

### 5.2 Proposed deletion manifest: 63 branches (owner approval required)

- The 50 fully integrated branches in §2.1
- The 6 divergent originals: `b02-2-rhythm-reference-grids`, `b03-5a-pitch-identity`, `b03-5c-reference-transactions`, `b03-5d1-symbolic-persistence`, `b03-6d-tonal-references`, `b03-6e-event-identity`
- The 6 `archive/*` branches above (their tags replace them)
- `claude/friendly-shannon-xni1sc`

After this, the live branches are `master`, `feature/xen-sound`, `phase-8a-temperament` (justified in §4) and this task's branch until it merges.

### 5.3 Execution, guards and restoration

Automation cannot do this step: in this session `git push` of a tag and `POST /git/refs` both return HTTP 403. The B.04.1 session hit the same limit. The owner runs [scripts/branch-cleanup.mjs](../scripts/branch-cleanup.mjs) from an up-to-date clone:

```sh
node scripts/branch-cleanup.mjs            # dry run: checks every manifest SHA against origin
node scripts/branch-cleanup.mjs --tag      # creates + pushes 58 annotated tags, verifies each on origin
node scripts/branch-cleanup.mjs --delete   # deletes the 63 branches, only after the guards below pass
```

Guards: the script refuses if any branch moved from its manifest SHA. `--delete` refuses unless every tag resolves on the remote to its manifest commit. It never force-pushes or rewrites history. The whole flow was tested against a local bare mirror of origin (67 heads):

- `--delete` before tagging refused with "58 archive tags do not resolve … Nothing deleted".
- `--tag` then `--delete` left exactly `master`, `feature/xen-sound`, `phase-8a-temperament` and the task branch.
- Restoring `b03-6d-tonal-references` from its tag SHA worked.

Restore any branch:

```sh
git push origin <head_sha>:refs/heads/<branch>
```

`<head_sha>` comes from the manifest, or from `git rev-parse history/<branch>^{commit}`.

### 5.4 Execution record

The owner approved the deletion on 2026-12-05 and ran `scripts/branch-cleanup.mjs`. Output:

```
63 branches proposed for deletion; 58 archive tags; 0 moved.
All 58 archive tags resolve on origin to their manifest commits.
Deleted 63 branches. Live: claude/determined-pascal-wtbu09, feature/xen-sound, master, phase-8a-temperament
```

Afterwards this session checked the result independently with `git ls-remote`:

- Exactly those 4 heads remain.
- All 58 `history/*` annotated tags exist, and each peels (`^{}`) to its manifest SHA.

Nothing was force-pushed or rewritten. Retired branches are restored from their tags (§5.3).

## 6. Source architecture and technical debt audit

**Dependency direction** (from static imports; no cycles): `xen-math` (re-exports the generated bundle of `src/`) ← `xen-rhythm` ← `xen-music` → `xen-audio` ← `xen-transport` (→ music, rhythm; audio injected) ← `apps/workstation`. `xen-audio` imports nothing. `public/app.js` (historical math playground) imports only the bundle. Shared packages have no DOM dependency.

| Area | Finding | Disposition |
|---|---|---|
| `xen-music` → `xen-audio` | `audio-events.mjs` and `pitch-contour.mjs` import `MIN/MAX_FREQUENCY` and `isAudibleFrequency` from Xen Audio. This is a documented, accepted dependency (XenSound D-003 keeps the constants stable) | Debt, low. Candidate to move the audible-range constants to a shared lower layer post-MVP. No change now |
| Generated files | `public/xen-tune-core.browser.js` is committed by design (no-build hosting); `bundle.sync.test.ts` and verify's rebuild-then-test guard it. `dist/` is ignored | Correct |
| Placeholder modules | 16 empty `src` modules (`export/{scl,kbm,tun,mts}`, `notations/{monzo,ed}`, `equaldiv/{additive,multiplicative,additiveReciprocal}`, `util/*`, `complexity/approx`, `scales/complexity/scaleMetrics`, `scales/compare/equivalence`, `temperament/commas`). 54 empty `…Spec {}` interfaces are re-exported in the public API. About 30 implemented files still start with a stale "TODO: Define … contracts" header | **Retained.** They are Phase 7–8 roadmap slots, and removing them changes the public API surface that `publicApi.test.ts` guards. Recorded as debt (roadmap P-4). Not demonstrably unnecessary, so not removed |
| Legacy compatibility | v1–v4 workstation envelopes, `xen-music-v1/v2`, legacy recovery decode and the legacy Hz audio API are all required for backward compatibility and are tested | Retain |
| Large modules | `apps/workstation/app.mjs` is 1311 lines / 89 KB, mostly minified-style long lines | Maintainability debt. No speculative refactor |
| Resource limits and precision | Budgets exist: `TEMPERAMENT_LIMITS`, symbolic document work budget, persistence capacity tiers (six tiers pass, §7), audio `maxVoices` 512 | Adequate for MVP |
| Error handling | Strict JSON decode, invalid-import rejection, storage-denied fallback, startup-failure banner: all exercised by browser tests (§7) | Adequate |
| Duplicate/obsolete implementations | None found on master. The only overlapping implementation is on `phase-8a` (§4) | — |
| `apps/workstation/RELEASE_AUDIT.md`, `docs/WORKSTATION_RELEASE_VERIFICATION.md`, `docs/PHASE_*_PLAN.md`, `docs/plan/*` | Historical (v0.1.0 / library phases) | Labelled historical in the [docs index](README.md) |

**Test and verification infrastructure.** Inventory:

- Core vitest: 56 files / 359 tests, run before and after the bundle rebuild.
- Music 72; Audio legacy suites + 15; Rhythm 60; **Transport 17** (C1); Workstation 95 unit + persistence capacity.
- Browser: IndexedDB, native canvas, file recovery, tonal, identity, transform, integrated workflows and latency in Chromium; IndexedDB through the portable suite in Firefox and WebKit; legacy, touch and B.02.6e/B.02.7 acceptance; native Audio and Music PCM; portable offline in three engines.
- B.04 evidence: Chromium fixture probe on 1.63.0 and 1.51.1, reproducibility, projects verifier.

No `.skip`/`.only`/`todo` occurs in any suite. Every test file is now referenced. Six workflows overlap only through path filters; no consolidation was needed without losing coverage.

**Dependency advisories** (`npm audit`, lock unchanged): **17 development-only** (14 moderate, 1 high `vite`, 2 critical `vitest`/`tinypool`). Every fix needs a major upgrade (Vitest 5.1.2, esbuild 0.28.2, ESLint 10.16.0, typescript-eslint 8.74.0). `npm audit --omit=dev`: **0**. The shipped HTML has no npm runtime dependencies. The residual risk is unchanged from the B.04.1 disposition (accepted, deferred): use locked installs and trusted inputs only, and never expose the Vite/Vitest servers. Tooling upgrades are roadmap P-3.

## 7. Final integrated verification report

Candidate: this milestone's head. Environment: Node 22.23.5, npm 10.9.9, Linux x64, clean `npm ci` (lockfile v3 unchanged), Playwright 1.63.0 with Chrome for Testing 158.0.8127.88.

| Check | Result |
|---|---|
| `npm ci` from scratch | pass |
| `npm run verify -- --unit` on `7d8b03c` (typecheck, tsc build, Core ×2, build:web, Music, Audio, Transport, Rhythm, Workstation, capacity) | **pass**: Core 359/359 ×2, Music 72, Audio legacy + 15, Transport 12 (pre-C1), Rhythm 60, Workstation 95, capacity 6 tiers (mixed near-limit decode 1475 ms) |
| `npm run verify -- --unit` on the candidate (after C1–C4) | **pass**: Core 359/359 ×2, Music 72, Audio legacy + 15, **Transport 17**, Rhythm 60, Workstation 95, capacity 6 tiers. Bundle unchanged |
| `npm run lint` after C2 | clean (0 problems) |
| Bundle reproducibility | `build:web` after C2 is byte-identical to the committed bundle (`997f8073…`) |
| Chromium browser release suite (`browser.mjs`; local run with the Firefox/WebKit loop removed because those engines are not installable here) | **pass**: all host fixtures; interaction latency (200 events / 2000 knots / 40 bound: viewport render p95 8.9 ms, frame misses 0, gesture p95 5.1 ms); legacy, touch, B.02.6e 1–18 and B.02.7 acceptance |
| Native Chromium PCM | Audio: static error 0.0000349 cents, curve max 0.0351 cents. Music: identity 0.04116555682287066, indexed recovery 0.04454631885538259, tonal snap 0.00201623 cents. Matches the accepted B.03.6g values |
| Portable offline (Chromium) | pass: tonal authoring, identity, ED transform, storage-denied v5, file startup/draw/audio/save-load |
| Native audio probe | Chromium pass. Firefox and WebKit not installed here |
| Ten acceptance projects | generator and independent wire verifier pass. All 10 v5 files plus manifest |
| Reproducible builds | Two independent clean installs/builds (separate worktrees): `dist/workstation`, `dist/mvp-test-projects` and `dist/mobile-listener` identical. Portable `index.html` SHA-256 **`c73ab7f838481874fb5ce6701d76685c571073280ef0219ca20ef7d43b1b60fb`**, the same as the accepted B.04.1 baseline |
| Pages layout smoke (staged exactly as `b04-mobile-pages.yml`, served locally, 390×844) | Listening lab: 10 tracks, playback advances. `/workstation/`: "Ready.". Projects served as `xen-workstation-v5`. No page errors |
| Hosted Pages | Deploy job success on `7d8b03c`. **Not smoke-tested against the live URL**: the sandbox blocks `nickvuci.github.io` and artifact downloads |
| Firefox and WebKit | Not run locally. **Passed in candidate CI** (§7.1) |
| Physical devices / Safari / listening | **Not performed** (B.04.2 remains open) |

Compared with the accepted baseline, every count and PCM metric is equal. The one exception is Transport, which rises 12 → 17 because of C1. No regressions.

### 7.1 CI on the candidate

See [B.04.3 CI evidence](#b043-ci-evidence), appended after push.

## 8. Pre-XenSound compatibility and integration plan

`feature/xen-sound` `fb16cf5`: merge base `3be829a`, 11 ahead / 2 behind `7d8b03c`. The 2 commits it lacks are #8: the Pages workflow and docs.

| Aspect | Finding |
|---|---|
| Conflicts | `git merge-tree` against `7d8b03c` is clean. C2 is byte-identical to its lint fixes, so they merge trivially. Its `xen-transport/package.json` is untouched, so C1 merges cleanly. Rechecked against the candidate in §7.1 |
| Scope | 41 files. Additive: `packages/xen-audio/{sound,engines,lab,bench}`, new tests, 2 workflows, `docs/xensound/*`. Shared code changed: `xen-audio/index.mjs` (+277/−14), `tests/render.mjs`, package test script, README line, the two lint fixes |
| Shared interfaces | Legacy API, `MIN/MAX_FREQUENCY` and node graphs are preserved (D-003). `scheduleFrequencyVoices` stays on its existing path (D-004). The new `createAudioEngine({budget=512})` OVE budget applies to instrument voices only; legacy voices count 1 OVE toward it. A `headroomGain` stage defaults to unity, so output is sample-identical |
| Voice lifecycle | `destroyVoice`/`fadeVoice`/`stop` now iterate `voice.sources`. Legacy voices fall back to `[oscillator]`. Cancellation keeps the 60 ms gate fade (D-011) |
| Transport, scheduling, latency | Transport and workstation are unchanged. The workstation still plays through the legacy Hz API, so accepted scheduling and latency are unaffected. The workstation suite plus three-engine browser tests passed on the XenSound branch ([47524415288](https://github.com/NickVuci/XenCore/actions/runs/47524415288)) |
| Persistence | No schema change. D-007 (sidecar `sound` section) is a direction only; a future schema needs separate approval |
| Tests | xen-audio legacy + 37/37, instrument PCM 45/45, lab 16/16 served and portable, all three engines in CI ([47524415142](https://github.com/NickVuci/XenCore/actions/runs/47524415142)). Missing: no Firefox/WebKit baseline numbers; no physical listening |
| Obsolete dependencies | None. `friendly-shannon` is its own ancestor and is retired |
| Docs | XenSound `PROGRESS.md` cites "xen-transport 12". After C1 it is 17; update it on the branch when merging master in |

**Strategy.** Merge #7 with a normal merge commit, no squash, so the XenSound history and decision log stay intact. Do it in this order:

1. Merge this B.04.3 work into `master`.
2. Merge `master` into `feature/xen-sound`, which must stay conflict-free.
3. Require green CI on #7 in every workflow and all three engines.
4. Merge.

Prerequisites:

- No product prerequisite blocks the merge.
- The owner should review XenSound decisions D-017–D-019 and D-021, and do the B05_2 §6 listening check. These are recorded as non-blocking.
- Wiring instruments into transport, xen-music or the workstation (B.05.8) and any persistence extension remain separate approvals.

## B.04.3 CI evidence

Candidate `0731a2e` (the next commit adds only this section). All workflows triggered by the change succeeded:

- [Core 47527442650](https://github.com/NickVuci/XenCore/actions/runs/47527442650): typecheck, build, tests before and after `build:web`, and the new **`npm run lint`** step.
- [Xen Music 47527442655](https://github.com/NickVuci/XenCore/actions/runs/47527442655).
- [Xen Workstation 47527442620](https://github.com/NickVuci/XenCore/actions/runs/47527442620), job 145697017881, Playwright 1.51.1. Log reviewed, 0 `not ok`:
  - Unit: Music 72, Audio 15, **Transport 17**, Rhythm 60, Workstation 95.
  - Firefox and WebKit: IndexedDB, native canvas, file/recovery, tonal, identity, transform and integrated-workflow hosts verified.
  - Native audio: Chromium, Firefox and WebKit pass.
  - Native PCM: Audio curve max 0.0350 cents. Music model-to-PCM passed.
  - Portable offline file startup/draw/audio/save-load: pass in all three engines.
  - Interaction latency, Firefox: viewport p95 15 ms, 0 frame misses, gesture p95 9 ms.
  - Interaction latency, WebKit: viewport p95 18 ms, 60 frame misses, gesture p95 15 ms. This matches the WebKit shared-runner figure already recorded in B.04.1 and is not a regression or hardware certification.

Xen Audio, XenSound, B.04 evidence and Pages workflows were not triggered: no path matched, or the branch is not `master`. Xen Audio files are unchanged. Pages and B.04 evidence will run when this merges to `master`.
