# B.07 — Xen Rhythm native workstation interface

**Status:** Draft design and staged implementation plan; implementation not yet authorized.  
**Date:** 2026-12-05 (Toronto).  
**Planning baseline:** [master cf8e2a2](https://github.com/NickVuci/XenCore/commit/cf8e2a2e0770e0e290bcd6f10c9d56b5ff955b20). Re-audit the authoritative head after the historical review remediations and test fixes land.  
**Predecessors:** B.02 Xen Rhythm, B.03.6 native tonal integration, left tuning rail, B.04 MVP acceptance, B.05 XenSound, B.06 Integrated Evaluation.  
**Scope:** Interface consolidation and exposure of existing rhythmic capabilities first; separately approved extensions second. This document does not authorize runtime changes or a release.

## 1. Objective

Make time organization as immediate, accessible and musically flexible as pitch organization in the native workstation. The left tuning rail organizes the vertical pitch axis; a collapsible bottom rhythm rail organizes the horizontal time axis. The piano roll remains a continuous freeform composition surface. Neither reference system is a compulsory musical grid.

A first-time user should be able to set 120 BPM, choose a familiar metre, turn guides and snapping on or off and compose without reading technical documentation. An experienced user should be able to construct multiple exact rhythmic references, inspect their phase relationships, edit variable tempo and choose how events relate to time without leaving the piano roll.

Success is not adding the largest number of controls. Success is making common tasks fast, complex tasks discoverable, and the mathematical meaning of every edit unambiguous.

### 1.1 Non-negotiable constraints

- Preserve freeform pitch and time, existing Note/Curve/Select/Pan workflows, all continuous contours, tonal identities and dependencies, sound assignments and modulation.
- New events default to absolute seconds, unless the user deliberately changes the existing default. Pitch and time anchoring are independent.
- Guide visibility, snap eligibility, global snapping, audition eligibility and event anchoring are independent. A reference edit alone must not quantize or move notes.
- Xen Rhythm remains the authority on exact coordinates, structures, mapping and rhythmic edits; Xen Music owns canonical events and transformations; Xen Transport owns scheduling; Xen Audio owns realized sound. No DOM dependency in these packages.
- One authoritative workstation document, revision, transaction coordinator, undo/redo history, recovery path and playback clock. No independent UI-side tempo map, duplicate grid model, shadow project or second history.
- Preserve the current single project codec and existing supported files, including XenSound. Do not resurrect obsolete format converters rejected by D-022, and do not add a schema or per-knot anchoring without separate approval.
- Preserve current regression assertions, resource budgets, deterministic behavior, portable offline operation and B.06 guided acceptance. No new unrelated features, theoretical engines, notation system or XenSound expansion.
- No implementation until the pending remediation/test work is integrated and its required CI is verified, the B.06 baseline has been captured, and the owner approves B.07.1. Physical and listening sign-off must not be inferred from automated results.

## 2. Repository grounding and migration inventory

The planning snapshot confirms that the mathematical foundation and substantial native functionality already exist. The work must build on the following actual entry points, not repeat B.02.

| Existing source | Observed role at planning baseline | Proposed action |
|---|---|---|
| [index.html](../apps/workstation/index.html) | Left tuning rail starts collapsed; advanced tonal references in properties; existing Rhythm and timing disclosure contains constant BPM, grid, show/snap/click, anchors, group onset quantization, text tempo map, click-only, named grids, nested levels and target selectors | Move or rehost existing rhythm controls into bottom rail; retain one authoritative control path and equivalent advanced access |
| [tuning-rail.mjs](../apps/workstation/tuning-rail.mjs), [tuning-rail-model.mjs](../apps/workstation/tuning-rail-model.mjs) | Native quick tuning interface; established precedent for simple presets, custom input, immediate undoable edits and advanced separation | Audit conventions; share suitable components, not pitch-specific logic |
| [app.mjs](../apps/workstation/app.mjs) | Existing rhythm target initialization/selection, syncRhythm, syncTempoEditor, rhythmicEdit, applyCommand/assignPrepared, gestures, guide rendering, transport and click-only integration | Extract presentation responsibilities incrementally; preserve existing command and session semantics |
| [rhythm-document.mjs](../apps/workstation/rhythm-document.mjs) | Validated nullable rhythm collection, empty-collection adapter | Keep canonical collection semantics |
| [tempo-editor.mjs](../apps/workstation/tempo-editor.mjs) | Exact text parser/formatter; validates numerical usability using Xen Rhythm | Retain advanced exact input; route graphical editing through the same canonical map validation |
| [pitch-document-session.mjs](../apps/workstation/pitch-document-session.mjs), [pitch-workstation-session.mjs](../apps/workstation/pitch-workstation-session.mjs) | Native document/session infrastructure | Reuse accepted revision-bound transactions, history and lifecycle; audit actual current APIs before designing changes |
| [viewport.mjs](../apps/workstation/viewport.mjs), [canvas-host.mjs](../apps/workstation/canvas-host.mjs), [native-canvas-edit.mjs](../apps/workstation/native-canvas-edit.mjs), [navigator.mjs](../apps/workstation/navigator.mjs) | Workstation viewport and native interaction modules | Reuse shared time projection and gesture lifecycle; test layout transitions and alignment |
| [Xen Rhythm](../packages/xen-rhythm/index.mjs), [Xen Music](../packages/xen-music/index.mjs), [Xen Transport](../packages/xen-transport/index.mjs) | Exact rhythm/tempo, canonical events and bounded scheduling | Reuse public APIs; identify gaps before proposing extensions |
| [evaluation](../apps/workstation/evaluation/), [B.06 record](B06_INTEGRATED_EVALUATION.md) | Integrated guided tests, fixtures, diagnostics, reports; RHYTHM-TEMPO and RHYTHM-GRIDS coverage | Expand the native Testing Centre with UI-specific cases and retain prior IDs |
| [workstation README](../apps/workstation/README.md), [roadmap](ROADMAP.md) | Current usage and status; B.06 owner tests and physical acceptance remain open | Update only after implementation/acceptance, not during draft planning |

Observed current controls are not proof of complete or correct behavior at the new baseline. B.07.1 must map every operation to source, canonical API, tests, present UI and proposed destination, and mark it implemented, partial, absent, or intentionally deferred. The proposal deliberately does not name a new API as if it already exists.

### 2.1 Important distinctions from B.03

| Pitch | Time |
|---|---|
| Tuning and scale references | Rhythmic reference grids and hierarchical levels |
| Reference root | Reference origin/phase in beat coordinates |
| Equave or repetition period | Rhythmic cycle period |
| Scale members and interval relationships | Ordered boundary positions and durations |
| Pitch guides | Temporal guides |
| Pitch snapping | Temporal snapping |
| Absolute frequency or explicit symbolic identity | Absolute seconds or rhythmic beat anchoring |
| Tuning changes may require preserve/follow | Tempo map changes affect beat-anchored timing, not seconds-anchored timing |

This is a UX correspondence, not an assertion of mathematical equivalence. In particular, current beat anchors refer to rhythmic coordinates, not a symbolic grid member. Do not introduce grid-qualified rhythmic identity or make grid removal trigger tonal-style dependency behavior unless a new architecture is explicitly approved.

## 3. Proposed interaction design

### 3.1 Layout

```text
+-----------------------------------------------------------+
| Transport / project / tools / playback position           |
+------+----------------------------------------------------+
|      |                                                    |
| T    |               Continuous piano roll               |
| u    |         horizontal pitch / vertical time guides    |
| n    |                                                    |
| i    |                                                    |
| n    |----------------------------------------------------|
| g    | Existing horizontal ruler / navigator              |
+------+----------------------------------------------------+
| ^ Rhythm | 120 BPM | 4/4 | 1/8 | Guides | Snap | Click    |
|          [References] [Tempo] [Editing] [Metronome]        | expanded only
|          contextual controls; optional aligned tempo lane  |
+-----------------------------------------------------------+
```

The rail is docked below the piano-roll region, not a floating modal and not another permanent right sidebar. Expand upwards in the sense that the panel takes additional vertical space from the roll; keep its header and collapse control visible. The tempo graph's plot area must share the piano roll's actual time-area bounds, excluding the pitch gutter and sidebar. Actual placement relative to the navigator must be verified at B.07.1. Prefer stable docked geometry over overlaying notes.

Desktop proposed defaults: collapsed header approximately 36–44 CSS px; expanded initial height approximately 200–260 px, adjustable via accessible resize handle, constrained by a usable minimum canvas height. These are design targets, not accepted measurements. On narrow/short screens use a compact summary plus an overflow row or accessible scrollable sheet, larger touch targets (prefer 44 CSS px), and a predictable close action. Never require horizontal page scrolling or hide transport controls. Support both rails open, landscape and portrait, theme changes and reduced motion.

Closing/reopening or resizing a rail is a view-only operation. It must not alter the current document, dirty state, selection, playhead, pitch/time extents or native history. Reflow must maintain a consistent viewport center/anchor policy; cancel a conflicting active gesture without committing it. Do not start audio on layout interaction.

### 3.2 Collapsed rail / quick controls

| Control | Proposed behavior |
|---|---|
| Rhythm disclosure | Expand/collapse; meaningful current summary: Free time, 4/4, Custom, Multiple grids, etc. |
| Tempo | Display constant BPM or current playhead BPM with an unmistakable Variable label; quick edit constant tempo only when unambiguous; replacing a variable map needs explicit confirmation/preview |
| Metre/cycle | Familiar presets (e.g. 4/4, 3/4, 6/8, 7/8) resolved to explicit period, pulses and groupings; Custom for unmatched exact structures |
| Subdivision | Common note-value or divisions-per-pulse shortcuts with clear units; Custom for weighted/nested structures |
| Guides | Existing global visibility, independent of snap/click |
| Snap | Existing global temporal snap; indicate active targets or no eligible targets |
| Click | Existing global metronome toggle, with active-target status; do not conflate with guides/snap |

The 4/4 and 120 BPM examples are illustrative, not a change to current new-project defaults. Free time is a first-class state; tempo may still exist for anchors/automation even when no guides are visible. A tempo number must explicitly identify its reference beat; conventional presets must declare the mapping between displayed note value and canonical beat units. Do not assume that 6/8 means six quarter-note beats or that a custom cycle is a time signature.

Prefer immediate, single-transaction changes for reversible, non-destructive edits (like the tuning rail). Keep uncommitted input drafts separate from canonical state; commit on explicit Apply/Enter or valid completed selection, never on partial typed input. Show inline errors, retain invalid draft for correction, allow Escape/Cancel and reset. Destructive changes and changes affecting existing beat-anchored events require meaningful consequence disclosure.

### 3.3 Expanded rail

Four proposed sections: **References**, **Tempo**, **Editing**, **Metronome**. Start with References on first expansion, remember the most recent tab for the session, and keep frequently used controls in the header. Use the terminology and disclosure patterns of the tuning rail. Avoid simultaneously showing every advanced input.

- References: basic reference presets and custom constructor; list of named references with per-level controls and advanced inspection.
- Tempo: constant or variable map, exact point table/text, optional full-width aligned graph, map origin and interpolation.
- Editing: snap targets, current anchor state, default new-event anchor, selected-event conversion, quantize group onset and approved transformations.
- Metronome: per-grid/level click selection, accents, coincidence mode, click-only audition and existing duration semantics.

A short help description and example should accompany unfamiliar controls, not appear as mandatory theory lessons. Use labels rather than color alone for reference identities, focus indicators and accessible status announcements. Tab order, Enter, Space, Escape and text entry must work natively. Consider a rhythm shortcut only after auditing collisions with T, transport, editing and B.06 modal keys. Do not steal shortcuts from focused inputs, buttons, disclosures or modal sessions. Maintain usable screen reader names and focus restoration.

### 3.4 Ownership and safe promotion of simple controls

The tuning rail owns specific tuning/scale references; rhythm needs an explicit equivalent ownership policy. Proposed: a designated quick reference (e.g. the established main grid if compatible), using an existing stable grid ID rather than a duplicate grid. If there is no compatible quick reference, offer an explicit Create or Select action. Never overwrite an arbitrary named grid or an entire collection through a preset. Preserve all unrelated grids, nested levels and exact origin values.

If an imported/custom reference cannot be faithfully represented in simple controls, show a read-only Custom summary and link to its advanced editor; no silent conversion. A preset replacement of a complex selected grid must identify which levels and grouping will be replaced. A reference removal only changes reference structure and relevant session selectors; never deletes notes. If no targets remain, clear/disable the corresponding operation coherently; retain unrelated targets. This mirrors lessons from the historical review remediation.

B.07.1 must decide whether a persisted owner ID is necessary. Prefer existing collection IDs or session-local selection; do not add hidden reserved references or a schema change merely to store a UI selection.

## 4. Musical semantics and architectural requirements

### 4.1 Reference construction

Expose supported Xen Rhythm constructions without forcing metre notation. Each named reference uses a stable ID, positive rational period, signed rational origin, level IDs, pulse weights, group counts and subdivision/refinement weights as accepted by the backend. Display actual boundary positions, hierarchy/roles and accent meaning. Exact input accepts the backend's existing grammar and bounds; UI display rounding is not written back to stored values.

Provide progressive disclosure: preset/equal pulse grid; grouped metre; unequal pulse or subdivision weights (including swing); nested refinements; concurrent phase-shifted grids. Example 3:4 equal-span polyrhythm uses two grids with the same period and three versus four pulses; polymetre uses different cycle periods. A 2+2+3 grouping has seven underlying equal units and group boundaries at 0, 2 and 4 relative units. An unequal 2:1 weighted pulse pair is not the same as two equal pulses with 2+1 grouping.

Guide rendering must preserve identity at coincidences, distinguish structural levels and avoid overdraw when zoomed out. Visual decimation never silently changes eligible snap or click targets. If the backend rejects a dense query, surface that limitation; no unbounded synchronous enumeration. Use existing limits and target policies. Optional color/label styling is a proposal; retain stable distinguishability without schema changes and do not represent it as existing persisted functionality.

### 4.2 Tempo map

The existing map uses exact rational beat positions, positive rational BPM, first-point elapsed seconds and outgoing interpolation. It supports step, linear-bpm, linear-period; the final point is step; point beats strictly increase. Extrapolation and numerical usability follow the accepted engine. Refer to [B.02.3](B02_3_TEMPO_MAPPING.md) for the formulas, domains, exactness and numerical bounds. Never fit a second arbitrary spline.

For beat displacement x in a segment, elapsed time is the integral of 60/BPM over beat coordinate. A four-beat 60-to-120 BPM segment lasts 4 seconds for step, 3 seconds for linear-period and 4 ln(2) ≈ 2.772589 seconds for linear-bpm. These provide independent test fixtures. Graphical lines plotted on an elapsed-seconds axis may not be straight for beat-domain interpolation; compute curve samples from the authoritative mapping. Show step discontinuities at the boundary and label interpolation per outgoing segment.

Current canvas/transport are elapsed-seconds oriented. Retain this primary projection initially. Beat labels may be projected onto that axis; displaying beat labels is not the same as implementing a beat-linear viewport. A true beat-linear workspace affects every gesture, viewport, audio cursor and navigator and requires a separate architecture proposal.

Graph x position maps to canonical beat using the engine inverse, y to BPM. A point drag needs an explicitly specified mapping snapshot: propose using the original map during a gesture for stable coordinate inversion, then display the candidate through the candidate mapping. B.07.1/4 must validate this interaction against alternatives, including behavior at adjacent points and an edited origin. Allow exact beat/BPM entry to avoid approximation; approximate inversions must be clearly labeled and converted only under accepted canonicalization/error policy. Do not silently rationalize non-rational results or claim precision the model cannot represent.

Tempo controls must handle single-point maps, positive bounded inputs, negative beat origins where allowed, invalid/duplicate/reversed coordinates, steep ramps, collapsed numerical widths, first/last-point operations, pre/post-map extrapolation and the backend point cap. A preview must be cheap/bounded, cancellable, and revision-bound; commit exactly the validated candidate, never a reconstructed approximation. If the tempo changes while playing, reuse accepted transport invalidation/restart policy; do not add live unsynchronized map changes. Define clearly whether playback is paused and whether playhead is preserved in seconds or beats; retain existing behavior until an alternative is approved.

### 4.3 Anchors, snapping and transformations

| Operation | Required meaning |
|---|---|
| Guide | Visual reference only |
| Snap | Assist placement/gesture targeting; not automatic anchor conversion |
| Quantize group onset | Existing explicit group translation policy; preserve relative structure, no independent rounding of all knots |
| Absolute seconds anchor | Tempo map changes leave absolute timing stationary |
| Rhythmic beat anchor | Tempo map changes re-realize the whole contour, including endpoints and interior knots |
| Anchor conversion | Explicit selected-event operation, preserve audible timing within existing error policy, reject when not representable rather than lose information |
| Reference edit | No event movement or anchor change |
| Pitch operation | No unrelated timing or rhythmic-identity changes |

Use exact target beats when available; do not round-trip untouched boundaries through displayed decimal seconds. Continuous curves under nonlinear tempo mapping require the existing native contour realization, not merely scaling endpoints. Preserve event IDs, pitch identities, gain, instrument links and automation with existing anchor semantics. Audit event-relative, absolute and rhythmic modulation timing when tempo or anchors change, and document any restrictions. Mixed-anchor groups use the accepted explicit group policy; never introduce an undocumented movement rule.

Additional start/end/duration quantization, temporal scaling, exact beat/seconds translation, reference-cycle translation, multiple directional snap policies or custom anchor semantics are optional follow-on features. Expose only existing operations in the first pass. For absent operations, define native-domain semantics, untouched boundaries, mixed selections, collision/ordering policy, automation implications, preview and exactness before obtaining approval. No mandatory feature expansion to finish the UI.

### 4.4 State ownership

| State | Authority |
|---|---|
| Tempo map, rhythm collection, anchored events, sound data | Existing canonical workstation document |
| Derived positions, guide candidates, graph samples, current BPM | Read-only projection from accepted services and viewport |
| Guide/snap/click target preferences | Existing session policy; qualified grid/level IDs; reset or reconcile on working-copy replacement |
| Panel open/height/tab, selected row, focus, viewport | View/session state; no musical undo or dirty changes |
| Input drafts, drag previews, errors | Transient UI state tied to source revision and relevant target/configuration |
| Undo/redo, save, recovery | Existing native coordinator; one atomic entry for one accepted musical edit |
| Audio/metronome scheduling | Xen Transport/Xen Audio through existing clock, limits and cancellation generation |

Read existing implementation to resolve details before introducing any new model. Do not alter current state persistence by assumption. When a document changes, invalidate stale previews, reconcile qualified selectors, avoid resetting valid unrelated selection and reflect current controls. A failed operation leaves the canonical document, history and audio state unchanged except for an explicitly documented safe stop policy.

## 5. Staged implementation

Each stage starts from the verified preceding commit, records source changes and tests, and ends with a reviewable acceptance record. Use small focused branches and PRs, following [BRANCHES](BRANCHES.md). Do not merge unrelated remediations wholesale into a feature branch without reconciliation.

### B.07.1 — Existing capabilities, architecture and UX specification

**Requirements R-001–R-004.** Rebase the plan on the authoritative head after historical fixes; inspect any new agent instructions, roadmap, B.06 acceptance status and current CI. Audit HTML, CSS, left rail model/controller, native coordinator, document/session and tempo/grid APIs, transport, viewport and existing tests. Inventory each rhythm control including advanced hidden controls, keyboard shortcuts, selectors, defaults, validation, canonical command and tests. Classify basic/advanced scope and missing features.

Deliver:
- Current-versus-target capability and requirement matrix, including existing test case IDs and regression assertions.
- Desktop and mobile wireframes (collapsed/expanded, both rails, graph, reference list, empty/error/custom and mixed-anchor states).
- Decision record: dock location/resize, quick reference ownership, units/presets, draft/commit policy, layout preference persistence, graph inverse policy, playback during edits, supported transformations and explicit non-goals.
- Test plan with before/after screenshots, performance baseline, supported browser/viewport matrix and exact oracle fixtures.
- Integration boundary and incremental migration map: which controls move, which controllers adapt, what remains under advanced access, where single authority lives.

Gate: owner approves UX and musical decisions; remediation and required baseline CI confirmed; no production changes in this stage. Unresolved design questions block the affected stage, not hidden assumptions.

### B.07.2 — Native bottom rail and essential controls

**R-010–R-016.** Build docked header and disclosure, responsive layout and keyboard/touch handling. Rehost existing basic tempo, grid, guides, snap and click controls through their existing behavior; keep all advanced operations reachable. Reuse the visual patterns and accessible controls of the left rail. Extract a small view/model adapter only where it reduces duplicated logic; proposed filenames rhythm-rail.mjs and rhythm-rail-model.mjs are suggestions, not existing files.

Steps: establish layout without musical changes; connect state from coordinator; move controls and preserve stable semantic selectors where practical; remove obsolete duplicate event listeners; implement presets with approved ownership/units; verify focus, errors, both rails, viewport geometry and no-op behavior. Keep old advanced controls temporarily if needed for migration but not duplicate editable authorities.

Gate: a user can compose in free time, set a standard grid, edit constant tempo, independently toggle guide/snap/click, collapse and reopen; no loss of existing capabilities, no project mutation from layout, no duplicate commits. Test at small touch and normal desktop sizes and run existing suite plus targeted rail browser tests.

### B.07.3 — Native reference manager

**R-020–R-026.** Expose named grid creation, edit, replacement, removal and supported duplication; use exact period/origin/weights, group counts and nested levels, preset/custom state and per-level guide/snap/click selectors. Present summary and advanced expansion; visualize cycle, group and subdivision hierarchy without treating rendered pixels as data. Show overlapping references and phase offsets. Preserve unrelated references and custom details. Handle empty collection, invalid IDs, duplicate names, incompatible simple preset, coincident guides, dense limits and selector cleanup.

Gate: 3:4, 2+2+3, weighted subdivisions and polymetre can be configured without using raw developer tools. Compare exact collection serialization and unchanged events before/after reference changes. Verify selectors and snap targets independently, undo/redo, save/reopen, recovery, deterministic coincidence and resource limits.

### B.07.4 — Tempo map editor and aligned lane

**R-030–R-038.** First rehost and improve exact text/table editing; preserve parser, validation and reset behavior. Then implement optional time-aligned graph with step, linear-bpm and linear-period, numeric point editor, add/move/delete, origin editing, preview and cancel. Distinguish a constant value from current variable tempo; protect quick constant replacement. Show candidate graph and event timing consequences, preferably counts of seconds/beat-anchored events and ghost projection of affected selection where feasible. If graph support is deferred, exact text editing must remain fully functional.

Gate: graphical and exact input with the same canonical values commit the same map; no drift in untouched values. Test analytic segment durations, inverse round trips, step right-continuity, ramps under zoom/pan, negative/nonzero origins, limits, stale previews, invalid values, undo/redo, save/reopen and audio alignment. Verify absolute-time events remain fixed and beat contours re-realize, including sound/automation compatibility.

### B.07.5 — Temporal identity and anchoring

**R-040–R-045.** Move existing new-event anchor and selection conversion controls into a discoverable contextual editing section, with a summary in the inspector where helpful. Present seconds, beats and mixed selection explicitly, including stored versus evaluated position/duration. Reuse canonical conversion commands and accepted full-contour realization; make rejection and preview consequences clear. Add no new anchor types.

Gate: create seconds/beat events; preserve timing on supported explicit conversions; tempo change affects only the appropriate domain; mixed selections behave according to existing policy; pitch identities, modulation, instrument links and history survive. Verify nonconstant ramp conversions, unrepresentable coordinates, exact untouched endpoints, cancellation and stale transactions.

### B.07.6 — Rhythmic editing and transformations

**R-050–R-055.** Rehost current group onset quantization and target selection; make drawing, moving, resizing and grouping respect independent temporal/pitch snap modes and approved anchor semantics. Keep existing gesture precision. Inspect selected-reference eligibility, exact guide capture, hidden targets and precedence at coincidences. Provide explicit preview/commit for any destructive or bulk operations that require it. Add only separately approved missing transformations, each with its own native-domain spec and independent oracle.

Gate: four pitch/time snapping combinations work; group quantization preserves the documented relative timing and pitch shape; same-anchor and mixed-anchor edits, full contours, stale and cancelled gestures, bounds and selected-target behavior pass. No unintended change to native pitch identity or sound assignments.

### B.07.7 — Metronome and rhythmic audition

**R-060–R-065.** Rehost global click, qualified click targets, existing merge/separate coincidence mode and click-only playback with end time. Use existing transport and bounded scheduler. Explain the difference between music+click and click-only; clicks never become musical events. Preserve current click-only finite-end, empty-project, seek, pause, stop, replay, tail and disable behavior documented in B.02.7. Expose existing accents/stream distinctions where supported; per-stream volume, mute/solo, custom timbre and other audio extensions need a capability audit and separate approval if absent.

Gate: conventional, additive, unequal and concurrent rhythm audition through existing audio clock; no phantom events or orphaned oscillators; native PCM/onset, simultaneous scheduling, seek/pause/stop, finite end and normal playback restored. Test target removal and safe behavior during edits. Listening quality remains a human check.

### B.07.8 — Integrated acceptance and release readiness

**R-070–R-076.** Extend the B.06 Testing Centre with deterministic fixtures, instructions, objective checkpoints, subjective questions, diagnostics, report export and retest IDs. Preserve existing catalogue and regression coverage. Audit every prior requirement against code/test evidence. Fix defects within scope, repeat integrated CI and portable artifact verification, reconcile documentation and produce a B.07 acceptance report with exact commits and CI links. No automatic release or claim of physical acceptance.

Gate: all mandatory objective checks pass on the candidate head; no outstanding severity-blocking regressions; owner runs the manual usability/listening/device suite or its status remains explicitly open. A release decision is separate from technical acceptance.

## 6. Acceptance matrix and verification

| Case ID | Scenario / objective oracle | Human observation |
|---|---|---|
| B07-RAIL-01 | Toggle/resize both rails; same canonical document, history, dirty state and selection; valid viewport projection | Discoverability, canvas space |
| B07-RAIL-02 | Keyboard and touch, focus restoration, Escape, no shortcut leakage to transport/canvas; no overflow in narrow viewport | Comfortable touch, clarity |
| B07-QUICK-01 | Free time to simple preset and back; unrelated custom grids preserved; correct explicit beat unit | Common tasks fast |
| B07-REF-01 | Exact 4/4 and 2+2+3 boundaries; group/subdivision distinction | Hierarchy legibility |
| B07-REF-02 | Equal-period 3:4 and different-period polymetre with signed phase; exact coincidences, independent selectors | Understand overlapping patterns |
| B07-REF-03 | Weighted/nested custom grid, edit/cancel/reload; no silent preset replacement or event changes | Constructor usability |
| B07-REF-04 | Remove last target, preserve other grids, empty state, undo/redo and reload selector reconciliation | Clear errors/status |
| B07-TEMPO-01 | Constant 120 BPM: 4 beats = 2 seconds for canonical BPM beat; nonzero origin | BPM readout |
| B07-TEMPO-02 | Four-beat 60→120 step/linear-period/linear-bpm: 4 / 3 / 4ln2 seconds; exact versus approximate paths | Ramp display and listening |
| B07-TEMPO-03 | Graph/table parity, same canonical candidate; aligned guide and cursor after pan/zoom/reflow; step discontinuity | Drag precision |
| B07-TEMPO-04 | Invalid/duplicate/reversed points, cap, stale preview, variable→constant confirmation, history/recovery | Errors understandable |
| B07-ANCHOR-01 | Seconds event fixed, beat event and complete contour re-realized on ramp; independent timing oracle | Predictability |
| B07-ANCHOR-02 | Preserve timing on supported conversion, reject unrepresentable changes, preserve pitch/sound metadata | Anchor language |
| B07-EDIT-01 | Off/pitch-only/time-only/both snap; exact target capture; unaffected axes unchanged | Freeform feel |
| B07-EDIT-02 | Mixed anchors/group onset, nonlinear movement and resize, untouched exact end, no knot rounding | Editing fluency |
| B07-CLICK-01 | 3:4 and phase-offset accents, merge/separate, native onset and silence checks | Audible distinction |
| B07-CLICK-02 | Click-only empty/nonempty project, end exclusive, pause/seek/stop, no events added | Audition workflow |
| B07-COMPOSE-01 | Compose free glissando over additive reference and tuned notes over variable tempo; save/reopen same canonical content | Creative usefulness |
| B07-PERF-01 | Near-limit reference/map, bounded guide/sample queries, repeated open/close/zoom, no runaway resource use | Responsiveness |
| B07-RECOVERY-01 | Reopen, IDB recovery, stale revisions and cancellation; supported project roundtrip | Confidence in recovery |
| B07-SOUND-01 | XenSound instruments and rhythmic/absolute/event-relative automation remain compatible under time edits | Musical continuity |

These proposed B07 IDs supplement, not replace, B.06 RHYTHM-TEMPO, RHYTHM-GRIDS, FREE-EDIT, VIEW-NAV, AUDIO-TRANSPORT and existing tonal/sound coverage. Fixtures should include literal rational and independently calculated expected outputs, not simply compare UI output to the same production function. Log anchor type, map, reference IDs, viewport, actual state, browser, device, revision, failure and reproduction steps. Use existing report format rather than introducing a second testing application.

### 6.1 Automated gate procedure

1. Pin baseline and candidate SHA, dependency lock, environment and browser versions. Record pre-existing failures and resolve or explicitly classify before claiming acceptance.
2. Use the repository's existing scripts: npm ci, npm run verify (consult scripts/verify.mjs and current CI for split flags), build/typecheck/lint and all mandatory workflows; run actual Chromium, Firefox and WebKit workflows, native PCM and portable offline build/reopen. Verify delivered artifact, not just a local equivalent.
3. Extend existing tempo-editor, native coordinator, canvas, viewport, tuning-rail, integrated oracle, browser, evaluation, portable and recovery suites as appropriate. Add rhythm-rail model tests and browser workflow tests; ensure they actually run in CI. Preserve assertions and use explicit readiness/state synchronization, not fixed sleeps or suppressed errors.
4. Test pointer cancellation, stale revisions, invalid input, undo/redo, history boundaries, reset/load/recovery, no-op and concurrent UI interaction. Compare canonical structures, not screenshots alone. Use deterministic seeds for randomized cases; retain reproduction data.
5. Capture representative and near-limit workload timings before and after; propose quantitative thresholds at B.07.1 based on baseline, accepted budgets and physical devices. Do not invent performance guarantees. Graph sample count and guide enumeration must scale with viewport/budget, not uncontrolled map length or cycle density.
6. Record candidate verification links, commands, actual results, skipped tests and limitations. A green merge or resolved review is not evidence that an underlying defect was corrected; inspect code and regression evidence. Use actual artifact integrity checks from historical remediation.

### 6.2 Guided human acceptance

- Conventional setup: compose with metre, subdivision and snapping without opening advanced controls; measure steps, time and discoverability.
- Experimental setup: add phase-shifted additive and 3:4 references; use free pitch/structured time and structured pitch/free time; assess whether visual and audible layers are comprehensible.
- Tempo composition: draw a glissando and pitched notes, deliberately mix anchors, create accelerando/ritardando, inspect and listen before/after.
- Touch/device: open both rails, edit values and graph, navigate, switch tabs, resize and close, compose and play on physical desktop/mobile; record device/browser, screen dimensions and audio output route.
- Record pass/fail/not-run for objective outcomes and separate subjective feedback (ease, confidence, clarity, musical usefulness, workload). Record defects with severity and retest status. Do not treat Playwright WebKit as actual Safari/iOS testing or native PCM as subjective listening.

## 7. Decisions requiring approval

| ID | Proposed decision | Status |
|---|---|---|
| B07-D01 | Bottom-mounted collapsible/resizable rhythm rail, left rail unchanged | Proposed (bottom preferred by owner) |
| B07-D02 | Always-available quick strip plus References/Tempo/Editing/Metronome | Proposed |
| B07-D03 | Explicit quick-reference ownership, preserve all other grids; no schema change | Proposed; audit existing IDs |
| B07-D04 | Conventional preset unit mapping; exact custom values remain authoritative | Proposed; specify before implementation |
| B07-D05 | Keep elapsed-seconds viewport; optional beat labels; defer beat-linear display | Proposed |
| B07-D06 | Shared project tempo map; step/linear-bpm/linear-period only | Existing model; graphical UX proposed |
| B07-D07 | Revision-bound graph gesture inversion, exact table alternative; playback policy unchanged | Proposed; requires audit |
| B07-D08 | Absolute time default; independent guides/snap/anchor/click, existing event-level identity only | Preserve accepted semantics |
| B07-D09 | Existing group onset quantization first; other transformations separately approved | Proposed scope boundary |
| B07-D10 | Session-local presentation and target policy unless existing persistence specifies otherwise | Proposed; verify |
| B07-D11 | Existing click engine and controls first; new audio options deferred | Proposed |
| B07-D12 | Baseline B.06 acceptance first; physical/listening sign-off separately recorded | Proposed gate |

## 8. Sequencing and handoff

Prioritize usability over expansion. B.07.1–3 deliver the essential rail and reference manager; B.07.4 delivers the tempo editor; B.07.5–7 integrate the existing editing/monitoring controls with consistent UX; B.07.8 consolidates acceptance. Optional new mathematics, a true beat-linear viewport, per-grid tempo maps, grid-qualified rhythmic identity, generated rhythmic MOS patterns beyond existing weighted structures, per-knot anchoring, notation and new audio features are outside the committed scope.

**Next authorized task after owner approval of this planning workflow:** complete B.07.1 only. Reconcile the draft against the current authoritative head and pending fixes; produce the capability matrix, wireframes, decision record, integration design and test matrix. Do not modify the runtime, persistence or release version. Return the proposed specification for approval before implementing B.07.2.

For each subsequent stage use the following handoff format: baseline SHA; stage and approved decisions; files changed; canonical semantics preserved; tests added and actual results; remaining blockers and manual acceptance; explicit next stage. No broad all-at-once rewrite.

## 9. Source records

- [B.02 roadmap](B02_XEN_RHYTHM_ROADMAP.md), [B.02.2](B02_2_RHYTHMIC_REFERENCE.md), [B.02.3](B02_3_TEMPO_MAPPING.md), [B.02.4](B02_4_MUSICAL_EVENT_INTEGRATION.md), [B.02.5](B02_5_RHYTHMIC_EDITING.md), [B.02.6e](B02_6E_WORKSTATION_INTEGRATION.md), [B.02.7](B02_7_INTEGRATED_RHYTHM.md).
- [B.03.6 proposal](B03_6_WORKSTATION_INTEGRATION_PROPOSAL.md), [B.03.6g acceptance](B03_6G_INTEGRATED_ACCEPTANCE.md), [current workstation guide](../apps/workstation/README.md), [architecture](WORKSTATION_ARCHITECTURE.md).
- [B.04.2 manual acceptance](B04_2_MANUAL_ACCEPTANCE.md), [B.06 integrated evaluation](B06_INTEGRATED_EVALUATION.md), [historical review remediation](B06_HISTORICAL_REVIEW_REMEDIATION.md), [XenSound decisions](xensound/DECISIONS.md).
- Existing tempo research and literature are recorded in B.02.3, including Dannenberg (1997), *Abstract Time Warping of Compound Events and Signals*, and Honing (2001), *From Time to Time: The Representation of Timing and Tempo*. The UI choices here are engineering proposals, not claims established by those papers.

Planning limitations: this document was grounded in the repository tree and targeted source/document reads at the pinned baseline, not a full runtime or CI audit. No code, tests, or project format are changed by this plan. Exact layout dimensions, names, shortcut, proposed additional options and stage identifiers remain subject to B.07.1 review.
