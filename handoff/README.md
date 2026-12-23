# Step 2 handoff (paused 23 December 2026)

Step 2, "Give XenCore the musical model", of the [plan](https://claude.ai/artifact/31FcG7aoxhNhhrtcoJb6mq). Nick approved step 2 only.
Step 1 is merged and live in all four repos. Work on a branch `reorg/step-2` per repo and open pull requests; Nick merges them.
**Delete this folder before opening XenCore's pull request.**

## Where it stands

- **XenCore, this branch:** `packages/xen-project/` holds the 24 modules, their tests and 25 sample projects. Lint, types, build and all 410 + 318 tests pass. No pull request yet.
- **XenSound, XenStudio, IntroToXen:** not started. The Studio still uses its own copies, so nothing live has changed.
- The modules were copied from XenStudio `48742f8`. If any changed there since, bring the change over.

## What differs from the Studio's copies, on purpose

- **Sound:** `sound-document` keeps the shape, references and edits. The engine registers six functions with `useSoundRules()`. Without an engine those parts are kept exactly as they are in the file.
- **Left out, for the Studio to keep:**
  - drawing (goes to XenRoll later): `GUIDE_PALETTE DEFAULT_OPACITY effectiveStyle dashFor guideStyle densityTiers minimumGuides hiddenText`
  - wording: `stateText summaryText REFINEMENT_MODES levelChain gridSummary`, the `text` of `alignment()`, `INTERPOLATION_LABELS modeText playheadTempo affectedText`, and all of `rhythm-editing-model` except `mixedBeat` (its rules are now `timingEdits`, which returns reasons)
  - sizes and the tempo graph: `DEFAULT_VIEW reconcileView RAIL_HEIGHT clampRailHeight TABLE_LIMIT sampleLane laneRange bpmToY yToBpm laneTicks`
- **Renamed exports:** see `renames.mjs`.
- **Tuning files:** the MIDI export uses XenCore's exact `.scl`, `.kbm` and `.tun` writers. The old `.kbm` was wrong for a tuning without 1/1.

## Left to do

**XenCore**
1. `package.json`: rename to `xencore` (planned for step 5, but every import line changes now anyway), version 0.1.0, `exports` for `.` (→ `packages/xen-math/index.mjs`, plus the frequency bounds), `./music ./rhythm ./transport ./project ./samples/*`. Today `.` points at `dist/`, which isn't committed. Update `publicApi.test.ts`. Keep the published address `lib/xen-tune-core.browser.js`.
2. Bring `integrated-oracle.nightly.mjs` and `persistence-capacity.mjs` from the Studio's tests into a nightly workflow.
3. Have the publish job tag each release (`vX.Y.Z`).
4. Update `AGENTS.md`, the README and docs; add a README for the package. Open the pull request.

**XenSound** (0.4.0)
1. Import `xencore` as a package (peer plus pinned dev dependency, so the Studio has one copy: documents and sound rules only work within one). Delete `scripts/stage-dependencies.mjs`. The test pages need an import map.
2. Add a sixth entry, `./project`: register the sound rules on import, and take `sound-playback`, `audio-export`, `track-mix` and `definitionAvailable sampleZones soundReport editInstrument convertInstrument trimInstrument`. Leave it out of the one-file library.
3. `renderSong` imports the Studio's microphone module. Pass recordings in as an option instead.
4. Take the tests `sound-document` (real engine), `sound-playback`, `audio-export`, `audio-events`, `sound-oracle.nightly`, and the long renders. Check that all 25 samples save back unchanged with the real rules.

**XenStudio**
1. Delete the moved modules and tests, the staging script and the sample generators (use `xencore/samples`). Keep the left-out parts above in small modules with their tests.
2. Switch to package imports, with an import map in `index.html` for the dev server; `build-release.mjs` replaces the first `<script>` and must cope with it. Browser tests that load modules by URL need changing too.
3. Add one command that moves to the newest library tags, and can try neighbouring checkouts.
4. Update `AGENTS.md` and `nightly.yml`.

**Then**
- Merge order: XenCore, XenSound, XenStudio, IntroToXen (tick step 2 in `PROJECT_GUIDE.md`). Pin to commits until tags exist.
- Check the piano-roll suite, portable app and night run (Firefox and WebKit run only in CI), and lessons and Tonnetz links. `sites.mjs` and `patch.mjs` serve the four built sites at their real addresses for IntroToXen's browser walk; fix the paths inside first.
- In the plan, remove step 1's "Ready to merge" line. Update the `xen-core` and `nick-vuci-applet` skills if the package is renamed.

## Good to know

- `architecture.test.ts` reads `from '…'` inside strings and comments as an import. Reword such text.
- Leftovers for Nick: close XenCore #45, #29 and #30 and XenStudio #3; delete XenStudio's branch `diag/other-browsers`.
