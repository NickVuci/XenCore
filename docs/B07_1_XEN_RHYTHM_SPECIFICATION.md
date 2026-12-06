# B.07.1 — Xen Rhythm architecture and UX specification

**Status:** Approved by the owner on 2026-12-06 with the recommended defaults (every §4 recommendation, including B07-D13 and B07-D21 for B.07.2). PR #18 and the superseded branch were not closed (no explicit instruction). B.07.1 itself changed no production code, test assertion or project schema. Implementation record: [B.07.2](B07_2_RHYTHM_RAIL.md).
**Date:** 2026-12-06.
**Authoritative baseline:** master [`4d90731`](https://github.com/NickVuci/XenCore/commit/4d90731fabb84c6e6f2a8b6b45dfb8c139512df8), which includes the B.06 historical review remediation (PR #16, CR-001 to CR-008 and the PR #16 follow-up), verification cleanup (PR #17) and the artifact download race fix (PR #20).
**Plan under reconciliation:** [B07_XEN_RHYTHM_UI_PLAN.md](B07_XEN_RHYTHM_UI_PLAN.md) (draft, PR #19, commit `e7d4be7`, planned against `cf8e2a2`).
**Next stage:** B.07.2, the native bottom rail and essential controls — implemented; see [B07_2_RHYTHM_RAIL.md](B07_2_RHYTHM_RAIL.md).

## Contents

1. Baseline verification
2. Reconciliation: plan against implementation
3. Capability matrix
4. Architecture decision record
5. Interface wireframes (desktop and mobile)
6. Interaction specification
7. Integration strategy and migration map
8. Requirement-to-test coverage matrix
9. Approval checklist and open questions

Classification used throughout:

| Class | Meaning | Approval |
|---|---|---|
| **I** | Existing capability already in the UI. B.07 rehosts it without changing its semantics. | Covered by approving B.07 scope |
| **X** | Existing Xen Rhythm/Music/Transport capability with no UI. B.07 exposes it as a pure interface over the existing API: no new mathematics, command semantics or persisted state. | Covered by approving B.07 scope, item by item in §3 |
| **N** | Genuinely new functionality: new semantics, command kind, rendering or audio policy, persisted state, or behaviour change. | **Separate explicit approval** (decision IDs in §4) |
| **D** | Deferred or non-goal. Not scheduled in B.07. | None |

---

## 1. Baseline verification

| Item | Result |
|---|---|
| Plan baseline to current head | `cf8e2a2..4d90731` changes only `.github/workflows/mvp-acceptance.yml` (+22 lines). The workstation runtime, packages and tests are byte-identical to the plan's baseline, so the plan's source observations still apply. |
| CI on `4d90731` | [Core verification](https://github.com/NickVuci/XenCore/actions/runs/47603903058) ✅ and [MVP candidate artifact integrity](https://github.com/NickVuci/XenCore/actions/runs/47603902968) ✅. The workflow-only change did not trigger Xen Workstation verification. Its last run was ✅ on `cf8e2a2`, which has identical runtime sources. The candidate-integrity failure on `cf8e2a2` is the race fixed by `ba29a5e`. |
| Local unit baseline (this session, Node 22.23) | `packages/xen-rhythm`: 60/60 pass. `apps/workstation/tests/*.test.mjs`: 104/104 pass. |
| Local latency baseline | Captured with the existing `measureInteractionLatency` harness (Chromium, 200 events / 2,000 knots, nonlinear tempo and grid): [interaction-latency-chromium.json](b07/baseline/interaction-latency-chromium.json). Viewport render p95 6.9 ms, gesture move p95 5.3 ms, commit p95 9.8 ms, save encode p95 65 ms. Soft targets only; a cloud container is not reference hardware. |
| Before screenshots and geometry | [desktop default](b07/baseline/desktop-1280-default.png), [desktop with Rhythm panel](b07/baseline/desktop-1280-rhythm-panel.png), [mobile default](b07/baseline/mobile-390-default.png), [mobile with Rhythm panel](b07/baseline/mobile-390-rhythm-panel.png), plus `*-geometry.json`. |
| Unmerged branches | `claude/relaxed-hopper-qfhajb` (`985794c`, tonal snap off after tuning removal) is superseded by CR-006 on master (`a423d54`, test `CR-006 …` in `tuning-rail.test.mjs`). `copilot/fix-candidate-job-failure` (PR #18) holds only an empty "Initial plan" commit and is superseded by PR #20. **Recommendation:** close both without merging. No outstanding remediation blocks B.07. |
| Open owner gates carried forward | B.04.2 physical acceptance and B.06 physical, listening and subjective tests remain open (ROADMAP). B.07 neither infers nor closes them. |

**Gate state for B.07.2:** remediation is integrated and CI is green. The B.06 baseline is captured above. The remaining blocker is the owner's approval of this specification.

---

## 2. Reconciliation: plan against implementation

These findings correct or sharpen the draft plan. They come from reading the source at `4d90731`.

| # | Finding | Evidence | Consequence for B.07 |
|---|---|---|---|
| F1 | All rhythm UI lives in **Properties ▸ Rhythm and timing**, a closed `<details id="rhythm-panel">` in a 245 px sidebar. Opened, it is **1,517 px tall** on desktop. On a 390 px phone it starts at y≈1215, below the canvas, which ends at y≈1068. **Focus canvas** (Shift+F) closes Properties, which hides every rhythm control. | `index.html` L309–368. `toggleCanvasFocus` (`app.mjs` L836). Baseline geometry. | This confirms the main usability problem. The bottom rail must stay available in Focus-canvas mode. |
| F2 | The **time navigator sits above the canvas** (grid row 2), and the seconds ruler is drawn inside the SVG's top band (y 0–28). Nothing is below the plot today. | `style.css` L77 and L88. `drawGrid` tick labels at y=18. | The rail docks in a **new grid row 4 below `.plot-shell`**. The plan's sketch of "navigator below the canvas" is wrong; no control moves. |
| F3 | A rhythm reference **requires a tempo map**: `createPitchDocument` rejects rhythm while `tempoMap===null`. A new project has `tempoMap:null`. "Set grid" stays **disabled until "Set tempo" has been pressed**: two clicks and two undo entries. | `pitch-document.mjs` `createPitchDocument`. `syncRhythm` (`app.mjs` L251). | A one-click first metre needs **one atomic tempo+grid edit**. That is a small new command form (**N**, B07-D13). |
| F4 | The quick grid already has a **stable owner ID: `main`**. "Set grid" always writes `withReferenceCollectionGrid(c,'main',…)` and leaves other grids alone. | `app.mjs` L271–277. | The quick-reference ownership question is answered with no schema change. The quick strip owns grid `main` only (B07-D03), mirroring the tuning rail's reserved `tuning` and `scale` reference IDs. |
| F5 | BPM counts **canonical beats per minute** and has no note value. Quick grids use **1 pulse = 1 beat** (period = pulse count). | `tempo-map.mjs`. B.02.3. `app.mjs` L274. | Metre presets must state their beat-unit mapping explicitly (B07-D04). |
| F6 | The global **Guides / Snap time / Metronome**, **New events**, **Coincident clicks** and **Click only / End** controls are *DOM state only*. They are not in coordinator settings, not in history and not persisted. The qualified **View/Snap/Click per-level selectors** are session settings (`rhythmVisible`, `rhythmTargets`, `rhythmClick`). These are reconciled on edit and undo, reset on load, and new grids default to show+snap, with click on cycle/pulse levels only. | `app.mjs` L83–93 and L142–155. `pitch-workstation-session.mjs` `initialSettings` and `reconcile`. | B.07 keeps this split exactly (B07-D10, D14). Rail state never enters history, dirty state or the file. |
| F7 | The tempo summary shows raw rationals ("Tempo: **120/1** BPM"). There is **no current-tempo readout** for variable maps, though `tempoAtBeat` exists. | Baseline screenshot. `syncRhythm`. | Formatting and a playhead tempo readout are **X** (read-only projections of existing APIs). |
| F8 | Guide styling distinguishes only **cycle vs everything else**. Pulse, group and subdivision levels and different grids look the same. CSS for `[data-grid-index]` is dead: no code sets that attribute. If guides exceed `maxGuides:512` in the view, **all rhythm guides are hidden** with the text "Guides hidden: …". | `style.css` L132 and L136. `drawGrid` (`app.mjs` L333–337). | Hierarchy styling and level-aware degradation are rendering policy (**N**, B07-D18). Snap and click eligibility never depend on rendering. |
| F9 | Anchor conversion uses `mode:'numerical'`. The backend also offers `mode:'exact'`. **Pitch-identity-bound events cannot convert time anchor** by design. **Mixed-anchor groups** cannot be moved together or quantized. | `app.mjs` L260–262 and L301. `native-canvas-edit.mjs` L201–210 and L70. | Keep all three restrictions and explain them in the UI. Exposing exact mode is deferred (B07-D20). |
| F10 | Musical edits **pause** playback and keep the playhead in **seconds** (`stopPlayback()` → `transport.pause()`). Toggling the metronome or coincidence pauses. Changing click-only or its end time **stops** and resets. | `rhythmicEdit`. `app.mjs` L294–300. | The plan's "playback during edits" question has its answer: keep current behaviour (B07-D07). |
| F11 | Backend capabilities with **no UI**: `createPulseReferenceCollection` (equal-span N:M streams), `countsByStep`/`weightsByStep` subdivisions, level/group/pulse **accents**, `transformReferenceGrid/Collection` (affine scale and shift), `rotateReferenceGrid`, alignment analysis (`commonRepetitionPeriod`, `cycleStartAlignment`, `guideCoincidencesInRange`), and the snap `direction`/`tie` options. Per-stream click `gain`/`duration`/`frequencyHz`/`accentHz` exist, but the app hardcodes pitches (660+110·i Hz, accent 990+165·i Hz). | `packages/xen-rhythm/*.mjs`. `packages/xen-transport/metronome.mjs`. `metronomeConfig`. | These are classified individually in §3. Most are **X**. Audio options are **N** or **D**. |
| F12 | The tempo command accepts `tempoMap:null` (return to unmapped time), but no UI exposes it and it is invalid while grids or beat events exist. | `native-canvas-edit.mjs` `boundedTempo`. | **D**: "Free time" in the rail means *no guides, snap or click*, not deleting the tempo map. |
| F13 | **The rhythm UI has 36 `rhythm-*` element IDs; browser and evaluation tests address 26 of them directly**, plus `data-rhythm-target`, `data-grid-id`, `data-level-id`, `.rhythm-guide[data-grid-ids]`. Five call sites open the panel with `#rhythm-panel summary`. B.06 catalogue hints say "Open Rhythm and timing under Properties". | `tests/browser.mjs` L945–1330. `native-canvas-browser.mjs` L50. `evaluation-browser.mjs` L21 and L91. `evaluation/catalogue.mjs` L65 and L171. | Migration **moves elements and keeps every ID** (B07-D15). Only the five panel-opener lines and two hint strings change. No assertion changes. |
| F14 | Keyboard shortcuts in use: N C V H T F Shift+F Space Home Delete/Backspace Escape arrows Ctrl/⌘+A/Z/Y. **R is free.** The global handler already ignores inputs, open dialogs and the evaluation panel. | `app.mjs` L854–878. | Propose **R** to toggle the rhythm rail, parallel to **T** (B07-D16). |
| F15 | The tuning rail sets a precedent: collapsed on load and not persisted. Each choice applies immediately as one undoable transaction. Escape inside the panel collapses it unless focus is in an input. On narrow screens it floats as an overlay sheet. "Advanced references…" opens the Properties disclosure. | `tuning-rail.mjs`. `style.css` L188–239. | The rhythm rail mirrors all five conventions (§6). |

---

## 3. Capability matrix

Columns: current UI (element IDs), canonical API or command, existing tests, B.07 destination (stage) and class. Commands are `host.prepare({kind,…})` in `native-canvas-edit.mjs`.

### 3.1 Tempo

| ID | Capability | Current UI | Canonical path | Existing tests | B.07 destination | Class |
|---|---|---|---|---|---|---|
| CT-01 | Set constant tempo | `#rhythm-bpm` + `#rhythm-tempo-apply` | `createConstantTempoMap` → `{kind:'tempo'}` | browser.mjs L946/L960; native-canvas-browser L51; evaluation RHYTHM-TEMPO; native-coordinator "identical tempo … no-op" | Quick strip **Tempo** field (B.07.2) | I |
| CT-02 | Exact variable map (text) | `#rhythm-tempo-origin`, `#rhythm-tempo-points`, `#rhythm-map-apply`, `#rhythm-map-reset` | `parseTempoEditor` → `{kind:'tempo'}` | tempo-editor.test (2); browser L1272–1289 | **Tempo ▸ Exact text** (B.07.4, rehosted in B.07.2) | I |
| CT-03 | Step / linear-bpm / linear-period, signed origin, extrapolation, 4,096-point cap | Text only | `createTempoMap` | xen-rhythm tempo-map.test | Same plus a point table | I |
| CT-04 | Tempo summary formatting (`120/1` → `120`) | `#rhythm-state` | `evaluateRhythmValue` (display only; never written back) | browser L1024/L1037 (contains-match) | Quick strip and Tempo tab | X |
| CT-05 | Tempo at playhead for variable maps | none | `secondsToBeat` + `tempoAtBeat` | none | Quick strip "Variable · ♩≈96.4 @ playhead" | X |
| CT-06 | Point table editor (one row per point: beat, BPM, interpolation; add/delete row) | none | Builds the same `{startSeconds,points}` → `createTempoMap` | none | Tempo ▸ Points (B.07.4) | X |
| CT-07 | Confirm before replacing a **variable** map with a constant | none (Set tempo silently replaces; undo is available) | none | none | Inline confirm (B.07.2) | **N** (B07-D21) |
| CT-08 | Aligned tempo graph lane (display) | none | Samples from `beatToSeconds` / `tempoAtBeat` over the view | none | Tempo ▸ Graph (B.07.4) | **N** (B07-D06) |
| CT-09 | Graph point drag and add (inverse mapping) | none | Original-map inversion snapshot → candidate `createTempoMap` | none | B.07.4 | **N** (B07-D07) |
| CT-10 | Return to unmapped time (`tempoMap:null`) | none | `{kind:'tempo',tempoMap:null}` | none | not offered | D |

### 3.2 References (grids)

| ID | Capability | Current UI | Canonical path | Existing tests | B.07 destination | Class |
|---|---|---|---|---|---|---|
| CG-01 | Quick main grid: N pulses × D equal divisions (1–16) | `#rhythm-pulses`, `#rhythm-divisions`, `#rhythm-grid-apply` | `equalReferenceLevel` + `subdivideReferenceLevel` → `withReferenceCollectionGrid(c,'main',g)` | browser L947 | Quick strip **Metre** + **Subdivision** (B.07.2) | I |
| CG-02 | Named grid add/replace: period, origin, pulse weights, group counts, subdivision weights | `#rhythm-grid-id`, `#rhythm-period`, `#rhythm-origin`, `#rhythm-weights`, `#rhythm-groups`, `#rhythm-subweights`, `#rhythm-grid-upsert` | `subdivideDuration`, `createGroupedReferenceGrid`, `appendReferenceSubdivision` | browser L1019–1038, L1135–1232 | References ▸ grid editor (B.07.3) | I |
| CG-03 | Remove named grid | `#rhythm-grid-remove` | `removeReferenceCollectionGrid` | browser L1232 | Row action "Remove" (B.07.3) | I |
| CG-04 | Append nested refinement level (weights) | `#rhythm-parent`, `#rhythm-level-id`, `#rhythm-refinement`, `#rhythm-level-add` | `appendReferenceSubdivision(g,parent,{weights})` | browser L1175 | Grid editor ▸ "Add level" | I |
| CG-05 | Per-level View / Snap / Click selectors | `#rhythm-targets` rows (`data-rhythm-target`) | `host.configure({rhythmVisible / rhythmTargets / rhythmClick})` | browser L1027–1046, L1150–1196 | References list, per level (B.07.3) | I |
| CG-06 | Grid list summary (ID · period · origin) | `.rhythm-target-heading` | collection read | browser (indirect) | References list rows | I |
| CG-07 | Equal-count (`count`) and per-parent `countsByStep` / `weightsByStep` refinements | none | `appendReferenceSubdivision` modes | xen-rhythm patterns.test | Grid editor "Divide by: equal count / weights / per-step" | X |
| CG-08 | Accents (group, pulse, level) | none (metronome already honours accents > 1) | `createGroupedReferenceGrid({groupAccents,pulseAccents})`, level `accents` | xen-rhythm; transport metronome tests | Grid editor ▸ Accents (B.07.3; heard in B.07.7) | X |
| CG-09 | Equal-span pulse streams (3:4, 3:5 …) | none | `createPulseReferenceCollection` (inserted grid by grid via `withReferenceCollectionGrid`) | xen-rhythm patterns.test | References ▸ "Add polyrhythm" (B.07.3) | X |
| CG-10 | Duplicate grid under a new ID | none | `withReferenceCollectionGrid(c,newId,existing.grid)` | none | Row action "Duplicate" | X |
| CG-11 | Shift (phase) and scale a grid exactly | Origin field only | `transformReferenceGrid({factor,pivot,shift})` | xen-rhythm patterns.test | Grid editor ▸ Phase shift; scale is **D** in B.07 | X / D |
| CG-12 | Rotate grid at a common boundary | none | `rotateReferenceGrid` | xen-rhythm patterns.test | Grid editor ▸ Rotate (advanced) | X |
| CG-13 | Cycle alignment and coincidence inspection (common period, next common downbeat) | none | `commonRepetitionPeriod`, `cycleStartAlignment` | xen-rhythm alignment.test | References ▸ "Alignment" read-out | X |
| CG-14 | Metre presets (4/4, 3/4, 2/4, 6/8, 5/4 3+2, 7/8 2+2+3, Free) | Pulse and division counts only | Built only from existing constructors on grid `main` | none | Quick strip **Metre** | X (preset table needs approval, B07-D04/D19) |
| CG-15 | Rename grid | none | Remove + add; changes qualified selector identity | none | not in B.07 | D |
| CG-16 | Role and grid hierarchy styling, per-grid labels | cycle vs rest only | rendering | browser `.rhythm-guide` counts | Canvas (B.07.3) | **N** (B07-D18) |
| CG-17 | Level-aware dense-guide degradation (drop finest levels first, explain) | All hidden past 512 | rendering, bounded `projectCollectionGuides` | none | Canvas (B.07.3) | **N** (B07-D18) |
| CG-18 | Bar.beat labels on the ruler | seconds only | `secondsToBeat` + grid `main` cycle | none | B.07.3 optional | **N** (B07-D05) |
| CG-19 | Persisted grid colour or name metadata | none | schema | none | not in B.07 | D (schema) |

### 3.3 Guides, snapping and metronome (global)

| ID | Capability | Current UI | Path | Existing tests | Destination | Class |
|---|---|---|---|---|---|---|
| CS-01 | Global guides toggle | `#rhythm-show` | DOM → `drawGrid` | browser L948, L1025, L1167, L1325 | Quick strip **Guides** | I |
| CS-02 | Global time snap | `#rhythm-snap` | DOM → `timeSnapEnabled` / `snapCollectionTime` | browser L965, L1044, L1196 | Quick strip **Snap** | I |
| CS-03 | Metronome toggle | `#rhythm-click` | DOM → `metronomeConfig` | browser L1016, L1240, L1294 | Quick strip **Click** | I |
| CS-04 | Coincident clicks merge/separate | `#rhythm-coincidence` | `collectionMetronomeAudioEvents({coincidence})` | browser L1041, L1242, L1296 | Metronome tab | I |
| CS-05 | Click-only playback with end time (≤3,600 s) | `#rhythm-click-only`, `#rhythm-click-end` | transport `standaloneEndSeconds` | browser L1294–1317 | Metronome tab | I |
| CS-06 | Per-stream click pitch, gain and length | hardcoded | transport stream options | transport tests | not in B.07 | **N** / D (B07-D11) |
| CS-07 | Stream mute/solo, custom timbre | none | none | none | not in B.07 | D |
| CS-08 | Snap direction (previous/next) and tie policy | none (nearest, earlier) | `snapCollectionTime({direction,tie})` | xen-rhythm collection-editing.test | not in B.07 | D (B07-D09) |

### 3.4 Temporal identity and editing

| ID | Capability | Current UI | Path | Existing tests | Destination | Class |
|---|---|---|---|---|---|---|
| CA-01 | Default anchor for new events (seconds/beats) | `#rhythm-new-anchor` | `drawCommand(doc,draft,anchor)` | browser L976/L986/L1059/L1205 | Editing tab, with a chip in the quick strip when Beats is selected | I |
| CA-02 | Selection anchor state (seconds / beats / mixed) | `#rhythm-anchor-state` | read | browser (indirect) | Editing tab and inspector summary | I |
| CA-03 | Convert selection to beats (numerical, timing preserved) | `#rhythm-beats` | `{kind:'convert-time',anchor:'beats',mode:'numerical'}` | browser L951; native-coordinator | Editing tab | I |
| CA-04 | Convert selection to seconds | `#rhythm-seconds` | `{kind:'convert-time',anchor:'seconds'}` | browser; native-canvas-browser L50 | Editing tab | I |
| CA-05 | Exact conversion mode | none | `anchorEventToBeats({mode:'exact'})` | xen-music | not in B.07 | D (B07-D20) |
| CA-06 | Bound (pitch-identity) events cannot convert time anchor | buttons disabled | native rejection | native-coordinator | Kept; Editing tab explains why | I |
| CA-07 | Quantize group onset (common translation; no knot rounding) | `#rhythm-quantize` | `{kind:'move-rhythm',snap:true}` → `planCollectionOnsetEdit` | browser L952, L1197; native-coordinator; integrated-oracle | Editing tab | I |
| CA-08 | Snap capture during draw/move/resize; exact guide beats kept | canvas | `canvasBeat`, `gesture.guideBeats`, `move-rhythm` | native-coordinator "native rhythm snapping …"; canvas-host.test; browser L965–990 | Unchanged | I |
| CA-09 | Mixed-anchor move rejection | canvas error | `moveCommand` | browser | Unchanged; Editing tab shows a "Mixed anchors" hint | I |
| CA-10 | Inspector shows stored beat values for beat events (read-only) | seconds only | read | none | Inspector subtitle (B.07.5) | X |
| CA-11 | Start/end/duration quantize, time scaling, beat or cycle translation, per-knot anchoring | none | none | none | not in B.07 | D / N |

### 3.5 Persistence, recovery, sound and layout

| ID | Capability | Status | Tests | B.07 requirement | Class |
|---|---|---|---|---|---|
| CR-01 | Tempo map and rhythm collection in `xen-workstation-project-v1` | Implemented, one codec | integrated-oracle; persistence-capacity; browser save/load | **Unchanged**. No schema change, no new fields. | I |
| CR-02 | IndexedDB recovery of the working copy | Implemented | indexed-recovery-browser; file-recovery-host-browser | Rail state is never recovered; musical edits through the rail are, as today | I |
| CR-03 | Session selectors reconciled on undo/redo/load | Implemented | browser L1037–1038; native-coordinator | Unchanged | I |
| CR-04 | XenSound instruments and expression under tempo or anchor edits (`carrySound`, D-030 event-time expression in realized seconds) | Implemented | sound-*.test; sound-browser | Unchanged. Regression required for every rail edit. | I |
| CL-01 | Rhythm controls location | Properties disclosure | browser (openers) | Bottom rail (B.07.2) | N (approved direction B07-D01) |

---

## 4. Architecture decision record

Status key: **Accept** (recommendation, owner confirms), **Choose** (the owner picks an option), **Approve-N** (new functionality needing explicit approval).

| ID | Decision | Recommendation and rationale | Status |
|---|---|---|---|
| **B07-D01** | Dock location and resize | Bottom rail in a new `.canvas-layout` grid row below `.plot-shell`, spanning all columns. The left tuning rail and the time navigator above the plot stay unchanged. Collapsed header is **40 px** (44 px on coarse pointers). The expanded body defaults to **220 px**, can be resized by dragging and by keyboard (↑↓ on the handle, 16 px steps; Home/End to min/max), and is limited to 140 px minimum and `min(50vh, 420px)` maximum. The canvas keeps at least `max(240px, 40vh)`. The rail appears in Focus-canvas mode, which fixes F1. | Accept |
| **B07-D02** | Information architecture | An always-visible quick strip, then four tabs: **References · Tempo · Editing · Metronome**. The first expansion opens References. The last tab is remembered for the session. | Accept |
| **B07-D03** | Quick-reference ownership | The quick strip owns **grid `main` only** (F4). If `main` exists but doesn't match a preset, the strip shows **Custom** read-only and offers "Edit in References". It never overwrites a non-matching `main` without a one-step inline confirm naming the levels to be replaced. Choosing **Free** turns off *global* guides, snap and click; it does **not** delete `main` or touch other grids, so changing your mind is free and history isn't flooded. No persisted owner flag and no hidden reserved grids. | Accept |
| **B07-D04** | Units for presets | The canonical beat is shown as **♩ = one beat**. Tempo is always labelled "♩ = N" (BPM per canonical beat), so it never hides a note value. Compound metres keep ♩ as the beat and *show* the felt pulse: 6/8 reads "6/8 · ♩.=80" at ♩=120. The alternative, re-labelling the beat as ♪ for /8 metres, makes the same BPM number mean different speeds depending on metre, and conflicts with existing files whose BPM is canonical. | Choose: (a) ♩ fixed (recommended) or (b) per-metre beat unit |
| **B07-D05** | Viewport projection | Keep the **elapsed-seconds** viewport. Optional bar.beat ruler labels (CG-18) are approve-N. A beat-linear viewport is out of scope. | Accept (CG-18: Approve-N) |
| **B07-D06** | Tempo model and graph | One project tempo map with step, linear-bpm and linear-period only, as today. Graph lane: x shares the plot's measured time area and y is log-BPM, auto-ranged to the visible points ±10%. Curves are sampled from the authoritative mapping (≤ 2 samples per CSS px, bounded by width, not map length). Step segments draw as vertical jumps at the boundary; each segment's interpolation is labelled. The graph is optional: exact text and table stay complete. | Approve-N (CT-08) |
| **B07-D07** | Graph gestures and playback | During a drag, invert pointer x→beat with the **pre-gesture map snapshot**, so neighbours and origin don't move under the pointer. y→BPM is displayed to 0.01. On release the candidate is **rationalised only as follows**: beat snaps to the nearest 1/48 beat (or the active snap target if Snap is on), and BPM to 0.01, shown as an exact fraction in the point table before commit. Esc cancels; one undo entry per gesture. Exact typing in the table is always the precise path. Playback: keep current behaviour (pause, keep seconds position, F10). | Approve-N |
| **B07-D08** | Independence and defaults | New events default to **seconds**. Guides, snap, click, anchor and reference edits stay independent. No reference edit moves events. Event-level anchoring only. | Accept (preserves accepted semantics) |
| **B07-D09** | Transformations in scope | Only existing ones: convert anchor and quantize group onset. CA-11 and CS-08 are excluded. | Accept |
| **B07-D10** | Persistence of preferences | Musical data is unchanged in the file. Qualified selectors remain session settings. Global toggles, new-event anchor, coincidence, click-only and end time, rail open state, height and tab are **session-only view state**, not persisted and not in history, like the tuning rail (F15). | Accept |
| **B07-D11** | Audio options | The existing click engine only. Per-stream pitch/gain/mute is deferred. The Metronome tab *shows* each grid's click pitch as a read-only label so streams can be told apart. | Accept |
| **B07-D12** | Gates | B.07.2 starts only after this approval. Physical, listening and device sign-off is recorded separately and never inferred. | Accept |
| **B07-D13** | Atomic first-use setup | Extend the existing `rhythm` command with an **optional `tempoMap`** (`{kind:'rhythm',rhythm,tempoMap?}`). `finish()` already accepts both, so this is validated by the same `boundedTempo` and `boundedRhythm` and produces one history entry. With no `tempoMap` it behaves exactly as today. Used only when the quick strip picks a metre in a project that has no tempo map: it sets the displayed tempo (default ♩=120) and `main` together. No schema change. | Approve-N |
| **B07-D14** | Ownership of global toggles | Move the DOM checkbox state into a pure `rhythm-rail-model` view state read by `app.mjs` (`timeSnapEnabled`, `metronomeConfig`, `drawGrid`). Same semantics, same element IDs, still session-only. This removes the current split between UI and logic. | Accept |
| **B07-D15** | Test and selector compatibility | Preserve **all 36 `rhythm-*` element IDs** (26 used directly by tests), `data-rhythm-target`/`data-grid-id`/`data-level-id`, `.rhythm-guide[data-grid-ids]` and visible labels such as "2 independent grids". Test edits are limited to replacing the 5 `#rhythm-panel summary` openers with an `openRhythmRail(page, tab)` helper. B.06 hint text changes from "Properties" to "the Rhythm rail below the piano roll". **No assertion is removed or weakened.** `#rhythm-panel` remains as the rail's root element. | Accept |
| **B07-D16** | Shortcut | **R** toggles the rhythm rail and focuses its header, mirroring T. It is ignored in inputs, dialogs and the evaluation panel by the existing guard. Escape in the rail (outside inputs) collapses it and returns focus to the toggle. | Accept |
| **B07-D17** | Lane alignment contract | The rail publishes `--plot-left` and `--plot-right` from `updatePlot()` (measured SVG plot rect relative to the rail). The tempo lane and any beat marks use them, so the lane's x(t) equals the canvas x(t) within 1 CSS px after pan, zoom, both rails opening and resize. | Accept |
| **B07-D18** | Guide rendering | Role styling: cycle solid 0.7, group solid 0.45, pulse dashed 0.4, subdivision dotted 0.25. A second and later grid gets an alternate dash plus an `aria`/title label with the grid ID (no colour-only cue). When density exceeds the budget, drop the finest *visible* levels first and state which were hidden, instead of hiding all. Snap and click eligibility are unaffected. | Approve-N |
| **B07-D19** | Preset table | Free; 2/4, 3/4, 4/4 (pulses=beats); 6/8 = period 3, six ½-beat pulses grouped 3+3; 5/4 = 3+2; 7/8 = period 7/2, seven ½-beat pulses grouped 2+2+3; 3:2 and 4:3 polyrhythm presets in References only. Subdivision chips: none, ÷2, ÷3, ÷4 (equal `count`) plus "Swing 2:1" (weights 2,1). Every preset resolves to an explicit grid shown in References. | Approve (with D04) |
| **B07-D20** | Exact anchor conversion | Keep numerical conversion only (current behaviour). Exact mode is deferred. | Accept |
| **B07-D21** | Variable → constant protection | When the map has more than one point, an edit to the quick Tempo field shows an inline "Replace N-point tempo map with ♩=X? [Replace] [Cancel]". With a constant map it applies immediately. | Approve-N |
| **B07-D22** | Inspector beat display | Beat events show "Stored: beat 3 + 1/2, length 1 beat" under the seconds fields (read-only). Editing beat values directly is out of scope. | Accept (X) |

**Non-goals (B.07):** beat-linear viewport, per-grid tempo maps, grid-qualified rhythmic identity, per-knot anchoring, notation, MIDI, rhythmic MOS generation beyond existing weights, new audio features, schema changes, removing the tempo map, rename grid, snap direction policies, new transformation types.

---

## 5. Interface wireframes

Widths are CSS px. `▾`/`▸` are disclosure states and `[ ]` are buttons. **Bold** marks the current value.

### 5.1 Desktop ≥ 1001 px, collapsed (default)

```text
┌ Save Load Undo Redo · Recovery ───────────────── ▶ ❚❚ ■  0 s  Locate  Vol  Follow ┐
├ Tool: Note Curve Select Pan · Select all Delete · Audition · Instrument ──────────┤
├───────────────────────────────────────────────────────────────┬───────────────────┤
│ Pitch − + Fit Hz │ Fit all · Fit selection · Reset view · Focus │ ▾ Properties      │
│    │ T │  [0 s] ▓▓▓▓▓▓▓▓ time navigator ▓▓▓▓▓▓▓▓ − + Fit [8 s]  │   Advanced sound  │
│ P  │ u │ Hz  1 s     2 s     3 s     4 s     5 s     6 s      │   Pitch snapping  │
│ i  │ n │ ┊   │   ┊   │   ┊   ┃   ┊   │   ┊   │   ┊   ┃   ┊    │   Advanced tonal  │
│ t  │ i │ ┊   │   ┊   │   ┊   ┃   ┊   │   ┊   │   ┊   ┃   ┊    │   Selection …     │
│ c  │ n │        continuous piano roll (unchanged)            │                   │
│ h  │ g │ ┊   │   ┊   │   ┊   ┃   ┊   │   ┊   │   ┊   ┃   ┊    │ (Rhythm and timing│
│    │   │                                                     │  moves to the     │
├────┴───┴─────────────────────────────────────────────────────┤  rail)            │
│ 𝅘𝅥 Rhythm ▴ │ ♩=[120] │ Metre [4/4 ▾] │ Sub [÷2 ▾] │ ☑Guides ☑Snap ☐Click │ R │   │
└───────────────────────────────────────────────────────────────┴───────────────────┘
```

* The quick strip is one row and never wraps on desktop. Its summary chip reads, by priority: `Free time` · `4/4 ÷2` · `Custom` · `4/4 + 2 grids` · `Variable ♩≈96`.
* Guides, Snap and Click are separate toggle buttons (`aria-pressed`) with text labels. Disabled with tooltip "Add a reference first" when no grid exists (current rule).

### 5.2 Desktop, expanded on References, both rails open

```text
├─┬──────────────┬─────────────────────────────────────────────────┤
│ │ Tuning ‹     │ (piano roll, height reduced by rail; ≥ 40vh)    │
│ │ Root  C4 …   │                                                 │
│ │ Period …     │                                                 │
├─┴──────────────┴─────────────────────────────────────────────────┤
│ ═════════════════════ resize handle (role=separator) ═══════════ │
│ 𝅘𝅥 Rhythm ▾ │ ♩=[120] │ Metre [4/4▾] │ Sub [÷2▾] │ Guides Snap Click │
│ [References] Tempo  Editing  Metronome                    ✕ (Esc) │
│ ┌ Grids ──────────────────────────────┬ main · 4/4 ÷2 ───────────┐ │
│ │ ● main   4 beats · origin 0   ⋯     │ Period 4  Origin 0        │ │
│ │   cycle         ☑View ☑Snap ☑Click  │ Pulses 1,1,1,1 Groups —   │ │
│ │   pulse         ☑View ☑Snap ☑Click  │ Levels: cycle › pulse ›   │ │
│ │   subdivision   ☑View ☑Snap ☐Click  │   subdivision (÷2)        │ │
│ │ ○ triples 2 beats · origin 0   ⋯    │ ▸ Accents  ▸ Advanced     │ │
│ │ [+ Add grid ▾]  [+ Polyrhythm…]     │ [Apply] [Revert]          │ │
│ │ Alignment: common cycle 4 beats     │ cycle preview ▕▔▔▔▕▔▔▔▕▔▔▕ │ │
│ └─────────────────────────────────────┴───────────────────────────┘ │
└───────────────────────────────────────────────────────────────────┘
```

* The left column is the grid list with per-level selectors (CG-05, the existing `data-rhythm-target` checkboxes). `⋯` opens Duplicate / Remove. The right column is the selected grid's draft editor: existing fields plus CG-07/08/11/12 under ▸ disclosures. The cycle preview is a 1-cycle exact boundary strip with tick height by role, labelled with fractions on hover or focus.

### 5.3 Desktop, Tempo tab with aligned lane (B.07.4)

```text
│ [References] [Tempo] Editing Metronome                                    │
│ Mode: (•) Constant ♩=[120]   ( ) Variable map      Playhead ♩≈96.4         │
│ View: [Graph] [Points] [Exact text]                                        │
│ BPM  ┃ 160┤            ╱╲                                                  │
│ (log)┃ 120┤●─────────●   ╲__________●                                      │
│      ┃  80┤                                                                │
│      ┃    └───┼───────┼───────┼──────  ← same x as canvas (D17)            │
│      ┃   step   lin-period  lin-bpm   step                                 │
│ Points: beat [0] ♩ [120] [step▾] ✕ │ beat [8] ♩ [120] [linear-period▾] ✕ … │
│ Start seconds [0]   [Apply map] [Reset]   ⚠ "2 beat-anchored events will   │
│                                             move; 5 seconds events stay"   │
```

### 5.4 Editing tab (B.07.5–6)

```text
│ References Tempo [Editing] Metronome                                        │
│ New events: (•) Seconds — stay put when tempo changes  ( ) Beats — follow   │
│ Selection: 3 events · Mixed anchors (2 seconds, 1 beats)                    │
│ [Anchor to beats] [Anchor to seconds]  ⓘ Pitch-bound events keep their time │
│ [Quantize group onset]  ⓘ Moves the group as one; never rounds knots.       │
│   disabled: "Select events with one anchor type" / "Enable a Snap level"    │
```

### 5.5 Metronome tab (B.07.7)

```text
│ References Tempo Editing [Metronome]                                        │
│ ☑ Click during playback   Coincident clicks: (•) Merge ( ) Separate         │
│ Streams: main ♪660/990 Hz · cycle, pulse   triples ♪770/1155 Hz · pulse      │
│ ☐ Click only (no notes)  End [60] s   ⓘ Clicks are never added as notes.    │
```

### 5.6 States

```text
Empty (new project, tempo map null):
│ 𝅘𝅥 Rhythm ▴ │ Free time │ ♩=[120] │ Metre [Free ▾] │ Guides Snap Click (disabled) │
  Choosing 4/4 → one atomic edit sets ♩=120 and grid main (D13); Guides+Snap on.

Custom main (does not match a preset):
│ … │ Metre [Custom ▾] "main: 7 pulses, groups 2+2+3, weighted" [Edit in References] │

Error (invalid draft):
│ ♩=[12o] ⚠ "Enter a positive number or fraction, e.g. 120 or 241/2"  (draft kept, Esc reverts) │

Variable map protection:
│ ♩=[100] → "Replace 3-point tempo map with ♩=100?  [Replace] [Cancel]" │

Dense guides (D18):
│ ⓘ "Subdivision guides hidden at this zoom; snap targets unchanged." │

Mixed anchors selected: Editing tab banner + quantize disabled with reason (CA-09).
```

### 5.7 Mobile ≤ 600 px

```text
Collapsed (bottom of the canvas, full width):
┌──────────────────────────────┐
│ piano roll (≥ 40vh)          │
├──────────────────────────────┤
│ 𝅘𝅥 4/4 ÷2 · ♩120  [G][S][C] ▴ │  44 px; G/S/C labelled toggles with aria names
└──────────────────────────────┘

Expanded (bottom sheet, max 70vh, scrolls internally, no page overflow):
┌──────────────────────────────┐
│ Rhythm               ✕ Close │
│ ♩=[120]  Metre [4/4▾] Sub[÷2▾]│
│ [Ref][Tempo][Edit][Click]     │  tabs scroll horizontally inside the sheet
│ main ▸ (tap to expand levels) │
│   pulse  View Snap Click      │  44 px targets
│ ...                           │
└──────────────────────────────┘
```

* If both rails are open on mobile, the tuning rail stays an overlay at the left and the rhythm sheet at the bottom. Opening one **does not** close the other. The sheet's top shadow keeps the canvas visible above it. Landscape phones (height < 500) cap the sheet at 60vh and keep the header row.

---

## 6. Interaction specification

### 6.1 Rail lifecycle

| Event | Behaviour |
|---|---|
| Load page or project | Collapsed. The tab resets to References on page load. View state is kept across project load, except that toggles become disabled if the new project has no grids (current rule). |
| Toggle (header button, **R**, chip click) | `aria-expanded` flips and focus goes to the first tab (open) or the toggle (close). No document, revision, dirty, selection, playhead or viewport time/pitch range change. The plot height reflows, then `render()`, through the existing ResizeObserver. |
| Resize handle | Pointer drag, or ↑↓/PageUp/PageDown/Home/End when focused. An active canvas gesture is **aborted, not committed**, before the layout changes (`abortGesture`). No audio starts. |
| Escape | Inside an input: revert that draft (§6.3). Elsewhere in the rail: close an open confirm, otherwise collapse the rail. Never propagates to the canvas handler. |
| Focus canvas (Shift+F) | The rail stays available. Its collapsed/expanded state is unchanged. |

### 6.2 Quick strip

| Control | Behaviour | Command |
|---|---|---|
| Tempo ♩=N | Text field accepting integer, decimal or exact fraction. Enter or blur commits; Esc reverts. Constant map: applies immediately. Variable map: inline confirm (D21). The display uses compact decimal (`120`, `120.5`); the exact value shows on focus. | `{kind:'tempo',tempoMap:createConstantTempoMap(text)}` |
| Metre | Menu: Free · presets (D19) · Custom… (opens References). Picking a preset writes grid `main` only. Free → turns global Guides/Snap/Click off (view state only). | `{kind:'rhythm',rhythm:with…('main',g)[,tempoMap]}` |
| Subdivision | none / ÷2 / ÷3 / ÷4 / Swing 2:1. Rebuilds `main` from the current preset plus its subdivision. Disabled with Custom main. | as above |
| Guides / Snap / Click | Independent toggles. Click toggling pauses playback (current). Snap toggling aborts an active gesture (current). | view state |
| Summary chip | Text from `readRhythmSummary(doc)`. `aria-live=polite` announces changes after undo or redo. | none |

All edits go through `rhythmicEdit(label,fn)`: one `host.prepare` → `assignPrepared`, one undo entry, labels as today ("Set constant tempo", "Set main grid"). Identical results are no-ops (existing `sameCanonical`) and create no history.

### 6.3 Drafts, validation and commit

* Drafts live in the rail controller and are keyed to `(revision, generation, gridId)`. If the document changes underneath (undo, load, another edit), the draft is discarded and fields re-read, the same as the tuning rail's `stale()`.
* Parsing happens on commit. Invalid input keeps the draft, marks the field `aria-invalid`, and shows the backend error text in a `role=status` line next to it. The document is untouched.
* Multi-field editors (grid editor, point table) use explicit **Apply** and **Revert**. Single fields commit on Enter or change.
* Destructive confirms (replace variable map, overwrite a non-matching `main`, remove grid) are inline, not modal, and name what is affected. Removing a grid also removes its selectors through the existing `reconcile`. Events never move.

### 6.4 Keyboard and accessibility

* Tab order: toggle → quick strip fields → tabs (`role=tablist`; ←→ moves, Home/End jump) → tab panel → close.
* Every toggle has a text label. Guide hierarchy is never conveyed by colour alone (D18). Help uses the existing `data-help` tooltip system.
* Live regions: the summary chip (polite) and the error line (status). Focus returns to the invoking control after an inline confirm.
* Touch: 44 px targets on coarse pointers, no hover-only information, and the sheet scrolls internally (`overscroll-behavior:contain`).
* Reduced motion: no expand animation under `prefers-reduced-motion`.

### 6.5 Tempo graph (B.07.4, if D06/D07 approved)

Pointer down on a point starts a gesture with snapshot `M0`. Move: candidate beat = `secondsToBeat(M0, t(x))`, clamped strictly between the neighbouring points' beats; BPM = exp(y⁻¹). The preview redraws with candidate `M1` (validated, cheap, ≤ width samples). Pointer up rationalises per D07 and commits `{kind:'tempo'}`. Esc or pointercancel discards. Double-click (or Enter on a focused point) opens it in the point table; Delete removes a non-first point. Adding a point is a click on the lane with Alt, or the "+ Point" button at the playhead. When an affected count can be computed it shows "N beat-anchored events will move".

### 6.6 Coexistence with the tuning rail

| Concern | Tuning rail | Rhythm rail |
|---|---|---|
| Owned references | `tuning`, `scale` | grid `main` |
| Shortcut | T | R |
| Off state | Free pitch (removes rail refs) | Free time (toggles off; keeps grids, D03) |
| Snap control | `#rail-snap` (session settings) | Snap toggle (view state) |
| Advanced | Properties ▸ Advanced tonal | Tabs inside the rail (no Properties dependency) |

The asymmetry in "off" is deliberate. Pitch references carry dependencies, and removing them is the tuning rail's accepted behaviour. Rhythm grids carry no event dependencies, so keeping them costs nothing and loses nothing.

---

## 7. Integration strategy and migration map

### 7.1 Single authority

```text
          ┌──────────── rhythm-rail.mjs (DOM controller, new) ───────────┐
 user ──▶ │ quick strip · tabs · drafts · confirms · graph gestures      │
          └───┬──────────────────────┬────────────────────┬──────────────┘
              │ pure                 │ commands            │ view state
              ▼                      ▼                     ▼
   rhythm-rail-model.mjs     app.mjs rhythmicEdit()     model.view {guides,snap,click,
   (presets, summary,        → host.prepare/commit       newAnchor,coincidence,clickOnly,
    readMain, planQuick)       (one history, one          clickEnd,open,height,tab}
              │                revision, recovery)        read by drawGrid / snapTime /
              ▼                      │                    metronomeConfig / drawCommand
   packages/xen-rhythm (unchanged)   ▼
                           native-canvas-edit.mjs  ← only change: rhythm command accepts
                                                     optional tempoMap (D13, if approved)
```

* There is no second tempo map, grid model, history or shadow project. The model's pure functions take `(doc, view)` and return command objects. `app.mjs` keeps transport, rendering and the commit path.
* Module size target: `rhythm-rail-model.mjs` ≤ 300 lines, `rhythm-rail.mjs` ≤ 400 lines, mirroring the tuning rail. In app.mjs, the rhythm block (L142–302, ~160 lines) shrinks to adapters.

### 7.2 Element migration (B.07.2 unless noted)

| Element ID(s) | From | To | Handler owner |
|---|---|---|---|
| `rhythm-panel` | `<details>` in Properties | Root `<section>` of the rail (keeps the ID; `aria-label="Rhythm"`) | rhythm-rail |
| `rhythm-state` | panel text | Summary chip | rhythm-rail |
| `rhythm-bpm`, `rhythm-tempo-apply` | panel | Quick strip (Apply stays as a visually compact button for tests and keyboard users) | rhythm-rail → rhythmicEdit |
| `rhythm-pulses`, `rhythm-divisions`, `rhythm-grid-apply` | panel | References ▸ "Main grid" quick form (used by metre presets) | rhythm-rail |
| `rhythm-show`, `rhythm-snap`, `rhythm-click` | panel checkboxes | Quick strip toggles (still `input[type=checkbox]`, styled as toggle buttons) | model view state (D14) |
| `rhythm-new-anchor`, `rhythm-anchor-state`, `rhythm-beats`, `rhythm-seconds`, `rhythm-quantize` | panel | Editing tab | rhythm-rail (B.07.5–6 adds explanations) |
| `rhythm-tempo-origin`, `rhythm-tempo-points`, `rhythm-map-apply`, `rhythm-map-reset` | panel | Tempo ▸ Exact text | rhythm-rail |
| `rhythm-click-only`, `rhythm-click-end`, `rhythm-coincidence` | panel | Metronome tab | rhythm-rail |
| `rhythm-grid-id`, `rhythm-period`, `rhythm-origin`, `rhythm-weights`, `rhythm-groups`, `rhythm-subweights`, `rhythm-grid-upsert`, `rhythm-grid-remove`, `rhythm-parent`, `rhythm-level-id`, `rhythm-refinement`, `rhythm-level-add` | panel | References ▸ grid editor (B.07.2 moves them as-is; B.07.3 adds the list and row actions around them) | rhythm-rail |
| `rhythm-targets` | panel | References ▸ grid list | rhythm-rail |
| `rhythm-density` | panel | Canvas notice line in the rail header | rhythm-rail |

### 7.3 Stage boundaries (unchanged from the plan, refined)

| Stage | Contents | Classes | Requires decisions |
|---|---|---|---|
| B.07.2 | Rail shell, layout row, resize, R shortcut, quick strip, move all controls with IDs, view-state model, summary formatting (CT-04), test opener helper | I, X | D01–D04, D10, D14–D17, D19; D13 and D21 if approved, otherwise deferred to B.07.3/4 |
| B.07.3 | Grid list and editor, duplicate, polyrhythm, accents, count/per-step refinements, phase/rotate, alignment read-out, guide hierarchy and degradation | X, N(D18) | D18 |
| B.07.4 | Point table, playhead tempo, affected-event counts, graph lane | X, N(D06/D07) | D06, D07 |
| B.07.5 | Editing tab explanations, inspector stored-beat display | I, X | D20, D22 |
| B.07.6 | Snap/quantize behaviour audit within the rail; no new transforms | I | D09 |
| B.07.7 | Metronome tab, stream labels | I | D11 |
| B.07.8 | Testing Centre cases, acceptance report | n/a | D12 |

Rollback: each stage is one PR. Because IDs are preserved, reverting a stage restores the previous layout without test churn.

---

## 8. Requirement-to-test coverage matrix

Requirement IDs extend the plan's numbering. "Existing" tests must keep passing unmodified, except the opener helper (D15). Proposed new tests are named so they can be found. Oracles are literal or independently computed values, never the production function under test.

### 8.1 Preservation (regression) requirements

| Req | Requirement | Existing evidence (must stay green) |
|---|---|---|
| R-001 | Tempo semantics: step / linear-bpm / linear-period; 4-beat 60→120 = 4 / 3 / 4 ln 2 s | xen-rhythm tempo-map.test; tempo-editor.test |
| R-002 | Seconds events fixed and beat events (full contour) re-realized on tempo change | native-coordinator "native rhythm snapping … tempo changes leave events intact"; evaluation RHYTHM-TEMPO; browser L960 |
| R-003 | Reference edits never move events or change anchors | browser L1232 (`removed.music` deepEqual) |
| R-004 | Quantize = common translation, no knot rounding; mixed anchors rejected | native-coordinator; integrated-oracle; browser L1197 |
| R-005 | Pitch identities, sound assignments and expression survive time edits | integrated-oracle (≥4,000 ops); sound-*.test; sound-browser |
| R-006 | One history, revision-bound plans, no-op edits create no history | native-coordinator "identical tempo map … no-op" |
| R-007 | Save/load/recovery round-trip of tempo and rhythm; one codec | integrated-oracle; indexed-recovery-browser; file-recovery-host-browser; persistence-capacity |
| R-008 | Metronome: merge/separate, click-only finite end, empty project, stop silences | browser L1240–1330; native-audio-probe |
| R-009 | Evaluation catalogue IDs and checkpoints unchanged (RHYTHM-TEMPO, RHYTHM-GRIDS, COMPOSE-RHYTHM, AUDIO-TRANSPORT, FREE-EDIT, VIEW-NAV, SOUND-*) | evaluation.test; evaluation-browser |
| R-010 | Interaction latency stays within the soft targets (edit p95 ≤ 50 ms, viewport ≤ 16.7 ms); no regression > 25 % against [baseline](b07/baseline/interaction-latency-chromium.json) on the same runner class | interaction-latency-browser (reported) |

### 8.2 New B.07 requirements

| Req | Requirement | Stage | Proposed test (type) | Oracle |
|---|---|---|---|---|
| R-011 | Rail is collapsed on load, sits between the plot bottom and the page bottom, spans the canvas width; toggling it changes no document, revision, dirty flag, selection, playhead or time/pitch range | 2 | `rhythm-rail-browser.mjs` "layout no-op" (browser) | Snapshot equality of `stateSummary()` before and after 10 toggles and resizes |
| R-012 | Both rails open: canvas ≥ max(240, 40vh); no horizontal page overflow at 1280×850, 1024×768 and 390×844 (portrait and landscape) | 2 | same, viewport matrix | `scrollWidth ≤ innerWidth`; rect checks |
| R-013 | R toggles; ignored in inputs, dialogs and the evaluation panel; Escape collapses and restores focus; tab-list arrow keys | 2 | browser keyboard test | `document.activeElement` IDs |
| R-014 | A resize or toggle during a canvas drag aborts the gesture without a commit | 2 | browser pointer test | revision unchanged |
| R-015 | All 36 `rhythm-*` element IDs exist exactly once and each still drives the same command | 2 | `rhythm-rail-browser` ID audit plus the full existing browser.mjs | ID list literal |
| R-016 | Global toggles live in view state, are independent and session-only (not in file, history or recovery) | 2 | `rhythm-rail.test.mjs` (model) plus a browser save test | Saved JSON has no new keys (byte-equal to the pre-B.07 encoder output for the same document) |
| R-017 | Quick tempo: `120`, `120.5`, `241/2` commit exact `120/1`, `241/2`, `241/2`; invalid input keeps the draft and leaves the document unchanged; a variable map asks for confirmation | 2 | model + browser | literal rationals |
| R-018 | Metre presets resolve to the D19 table, write only `main`, preserve other grids byte-identically, and a Custom `main` is never overwritten without confirmation | 2 | model (unit) | Literal boundaries: 4/4 pulses `[0,1,2,3]`; 7/8 pulses at `k/2`, groups at `0, 1, 2` beats; 6/8 groups at `0, 3/2` |
| R-019 | First metre in a project without a tempo map = **one** undo entry setting ♩=120 and `main` (D13) | 2 | native-coordinator extension (unit) + browser | `history` length +1; undo restores `tempoMap:null, rhythm:null` |
| R-020 | Summary chip text for free / preset / custom / multi / variable states; rationals shown compactly | 2 | model unit | literal strings |
| R-021 | Grid list shows every grid and level; per-level selectors equal the session settings; removing the last snap target disables snapping coherently (CR-006 analogue) | 3 | model + browser | settings arrays |
| R-022 | Duplicate, polyrhythm (3:4 equal span), accents, count/per-step refinements and phase shift produce the backend-constructed grid exactly | 3 | model unit | Literal: 3:4 over 4 beats → onsets `{0,4/3,8/3}` and `{0,1,2,3}`; common cycle 4 |
| R-023 | Guide hierarchy classes by role; dense views drop the finest levels first, state it, and leave snap/click targets unchanged | 3 | browser | Class counts; snap result equal before and after zoom-out |
| R-024 | Alignment read-out equals `commonRepetitionPeriod` for 2 vs 3 beats (6) and 7/2 vs 4 (28) | 3 | model unit | literals |
| R-025 | Point table and text editor commit identical canonical maps; untouched points are byte-identical | 4 | model + browser | `serializeTempoMap` equality |
| R-026 | Playhead tempo readout: constant 120 → "120"; 60→120 linear-bpm over 4 beats at t = 4 ln 2 / 2 s reads ♩≈84.85 (√2·60) | 4 | model unit | analytic value |
| R-027 | Graph lane x(t) matches canvas x(t) within 1 px after pan, zoom, resize and both rails toggling; step discontinuity drawn at the boundary | 4 | browser geometry | Pixel comparison against `x()` |
| R-028 | Graph drag uses snapshot inversion; Esc cancels with no history; commit equals the table-entered value at the same rationalised coordinates | 4 | browser + model | canonical map equality |
| R-029 | Editing tab: anchor buttons and quantize enablement match current rules; reasons are shown for disabled states (mixed, pitch-bound, no snap level) | 5–6 | browser | disabled flags + text |
| R-030 | Inspector shows stored beats for beat events without changing edit semantics | 5 | browser | literal "beat 3 + 1/2" |
| R-031 | Four snap combinations (pitch off/on × time off/on) leave the unaffected axis exact | 6 | existing canvas-host.test + new browser case | exact values |
| R-032 | Metronome tab: stream labels match `metronomeConfig` pitches; no project events added by click-only | 7 | browser | `660+110i` literal |
| R-033 | Testing Centre adds B07-RAIL-01/02, B07-QUICK-01, B07-REF-01..04, B07-TEMPO-01..04, B07-ANCHOR-01..02, B07-EDIT-01..02, B07-CLICK-01..02, B07-COMPOSE-01, B07-PERF-01, B07-RECOVERY-01, B07-SOUND-01 (plan §6) **in addition to** existing IDs | 8 | evaluation.test + evaluation-browser | catalogue ID set ⊇ existing set |

### 8.3 Verification matrix

| Layer | Command | Browsers and viewports |
|---|---|---|
| Unit | `npm run verify -- --unit` (adds `rhythm-rail.test.mjs` via the existing `apps/workstation/tests/*.test.mjs` glob) | Node 22 |
| Browser | `npm run verify -- --browser` (adds `verifyRhythmRail` to browser.mjs, next to `verifyTuningRail`) | Chromium (all), Firefox and WebKit (latency and rail smoke, as existing); 1280×850, 1024×768, 390×844 touch, 844×390 touch |
| CI | Xen Workstation verification, Core verification, MVP candidate artifact integrity, portable build | as configured |
| Screenshots | Before images in `docs/b07/baseline/`; each stage adds an `after/` set with the same names | desktop and mobile |
| Manual | Plan §6.2 guided acceptance; physical device and listening tests recorded separately | owner |

---

## 9. Approval checklist and open questions

Please approve, amend or reject each item. Unapproved **N** items are dropped from their stage; nothing else is blocked.

| # | Item | Default if not answered |
|---|---|---|
| 1 | Scope and classification of §3 (I and X items) | Required |
| 2 | B07-D01 dock geometry (40 px header, 220 px default, resizable) | Required |
| 3 | B07-D04 beat unit: **(a) ♩ fixed** or (b) per-metre | (a) |
| 4 | B07-D13 atomic first-use tempo+grid edit (small command extension, no schema change) | Without it: two-step setup, as today |
| 5 | B07-D18 guide hierarchy styling and level-aware degradation | Without it: current styling |
| 6 | B07-D19 preset table (6/8 and 7/8 definitions) | Required with #3 |
| 7 | B07-D21 confirm before replacing a variable map | Without it: immediate (undoable) |
| 8 | B07-D06/D07 tempo graph lane and drag rationalisation (1/48 beat, 0.01 BPM) | Without it: table and text only |
| 9 | B07-D05 optional bar.beat ruler labels (CG-18) | Not built |
| 10 | B07-D15 test-opener helper and B.06 hint text edits (no assertion changes) | Required for migration |
| 11 | B07-D16 R shortcut | No shortcut |
| 12 | Close superseded PR #18 and branch `claude/relaxed-hopper-qfhajb` | Leave open |

**On approval:** B.07.2 starts from the approved head on a new focused branch. The handoff format follows plan §8: baseline SHA, approved decisions, files changed, preserved semantics, tests and actual results, blockers, next stage.
