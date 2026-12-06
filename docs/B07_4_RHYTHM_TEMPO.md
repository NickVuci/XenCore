# B.07.4 — Tempo: point table, playhead tempo, timing preview and tempo lane

**Status:** Implemented on branch `claude/magical-curie-agmnme`; awaiting owner review. No pull request has been opened.
**Date:** 2026-12-06.
**Builds on:** [B.07.3](B07_3_RHYTHM_REFERENCES.md), which is still awaiting owner review.
**Specification:** [B07_1_XEN_RHYTHM_SPECIFICATION.md](B07_1_XEN_RHYTHM_SPECIFICATION.md), §7.3 stage 4: CT-02, CT-06, CT-08, CT-09, B07-D06, B07-D07 and B07-D17; requirements R-025 to R-028. Plan: [B07_XEN_RHYTHM_UI_PLAN.md](B07_XEN_RHYTHM_UI_PLAN.md) §5, B.07.4.
**Project schema:** unchanged. Every tempo edit is one `{kind:'tempo'}` command through the existing coordinator, with one history entry. No new mathematics: all values come from Xen Rhythm's `createTempoMap`, `beatToSeconds`, `secondsToBeat` and `tempoAtBeat`.

## 1. What changed for the user

The **Tempo** section of the Rhythm bar now has:

- **Mode line:** it names the state, so a constant value is never confused with a variable map:
  - "No tempo map: free time …";
  - "Constant tempo · ♩ = 120 from beat 0 at 0 s.";
  - "Variable tempo · 3 points (linear bpm, linear period) · ♩ 60 → 90."
- **Playhead tempo:** "Playhead ♩ = 120" where the tempo is held (step or constant segment, after the last point, or exactly at a point). Inside a ramp it reads "Playhead ♩ ≈ 84.85", two decimals and marked as approximate.
- **Start seconds:** one field, used by both the point table and the exact-text editor (origin editing).
- **Points table:** one row per point, with beat, ♩ and the curve to the next point (Step, Linear BPM, Linear period).
  - Integers, decimals and fractions are accepted and stored exactly (`120.5` → `241/2`, `1/3` stays `1/3`). Beats and Start seconds may be negative.
  - **+ Point at playhead** adds a row at the playhead (beat rounded to 1/48, tempo there: exact where held, 0.01 in a ramp). **✕** deletes a row. The first row anchors Start seconds and cannot be deleted.
  - Edits are a **draft**. While it differs from the project, the line under the table previews the timing consequence, for example "Preview: 1 beat-anchored note will move; 1 seconds note stays in place." The lane shows the candidate curve dashed over the current one.
  - **Apply points** (or Enter) commits the draft as one undoable edit ("Set tempo points"). **Revert** (or Escape in a cell) restores the project's values.
  - An invalid value marks its cell (`aria-invalid`), names the row ("Row 2 ♩ must be greater than zero.") and disables Apply. The project is not changed.
  - If the project's map changes underneath an edited draft (undo, load, another editor), the draft is reset and the bar says so.
  - Maps with more than 64 points are edited as exact text; the table says so.
- **Exact text** stays complete and unchanged in behaviour (same parser, validation and Reset fields).
- **Tempo lane** (the "Tempo lane" switch; off by default, session-only):
  - A strip at the top of the expanded bar. Turning it on grows the bar to at least 300 px, so the sections are not squeezed.
  - Its x axis is the piano roll's measured time area (D17), so beat 3 in the lane is directly under beat 3 on the canvas after pan, zoom, resize, or with the tuning rail open. The y axis is log-BPM, auto-ranged to the visible values ±10 %, with tick labels in the gutter.
  - The curve is sampled from the authoritative mapping (at most 2 samples per pixel). Held segments are flat with a vertical jump at the boundary, and segments wide enough carry their curve name ("step", "lin. BPM", "lin. period"). The playhead is drawn in the lane as well.
  - **Drag a point** to change its beat and tempo; the first point keeps its beat (it anchors Start seconds), so it only moves in tempo:
    - x is inverted through the map as it was before the drag, so neighbours and the origin never move under the pointer;
    - the point stays strictly between its neighbours;
    - the table shows the candidate values while dragging;
    - on release the beat is rounded to 1/48 (or taken from the active Snap time target, if one is admissible) and the tempo to 0.01, both exact fractions. That is one undo entry ("Move tempo point");
    - **Escape** cancels with no history entry and does not collapse the bar.
  - **Alt+click** on the lane adds a point there ("Add tempo point").
  - With a point focused: **Delete** removes it ("Delete tempo point"; the first point is refused with a reason), and **Enter** or a double-click jumps to its table row. Delete on a tempo point never deletes notes.
  - When more points are in view than can be picked apart (about one per 12 px), the lane draws the curve only and asks to zoom in or use the table.

## 2. Files

| File | Change |
|---|---|
| `apps/workstation/rhythm-tempo-model.mjs` | **New, pure.** Exact signed number text, rows ⇄ canonical map, `planMap`, insert/move/remove point (untouched points keep their exact strings), D07 rationalisation and neighbour clamp, mode and playhead read-outs, affected-event counts, lane sampling, log axis and ticks |
| `apps/workstation/rhythm-tempo.mjs` | **New.** Tempo section controller: table draft with preview/revert, read-outs and the lane (rendering, drag with snapshot inversion, Alt+click add, keyboard delete, Escape cancel, stale-draft reset) |
| `apps/workstation/index.html` | Tempo section rebuilt around the existing IDs (`rhythm-tempo-origin`, `rhythm-tempo-points`, `rhythm-map-apply`, `rhythm-map-reset`). New: `rhythm-tempo-mode`, `rhythm-tempo-playhead`, `rhythm-tempo-lane-toggle`, `rhythm-tempo-table`, `rhythm-points-limit`, `rhythm-point-add`, `rhythm-points-apply`, `rhythm-points-revert`, `rhythm-tempo-impact`, `rhythm-tempo-message`, and the lane `rhythm-tempo-lane` / `rhythm-tempo-graph` / `rhythm-lane-note` |
| `apps/workstation/style.css` | Lane, curve, candidate, points, playhead, table, coarse-pointer sizes |
| `apps/workstation/app.mjs` | Creates the Tempo controller with the plot's time geometry, playhead position and the active time-snap target. Redraws the lane with the grid and the playhead with the cursor, and resets it on project replacement |
| `apps/workstation/rhythm-rail.mjs` | `onToggle` callback and `ensureHeight(px)` (view state only) |
| `apps/workstation/README.md` | Tempo paragraph |
| `apps/workstation/tests/rhythm-tempo.test.mjs` | **New**, 9 unit tests |
| `apps/workstation/tests/rhythm-tempo-browser.mjs` | **New** browser suite, registered in `browser.mjs` for every engine |
| `docs/b07/b074/` | Desktop and phone screenshots of the Tempo section and lane |

No existing test was changed. Nothing outside `apps/workstation` changed.

## 3. Semantics preserved

- **One tempo map.** The table, the lane and the text editor each build a complete map with `createTempoMap` and commit `{kind:'tempo'}`. There is no shadow map, no second history and no persisted view state. An identical map is a no-op (no history entry).
- **Exactness.** Values typed in the table are stored exactly. Rounding happens only in the graphical gesture, as B07-D07 specifies, and the result is shown as exact values in the table. Untouched points stay byte-identical after any move, insert or delete (unit-tested). The one exception is deleting the last point: the new last point becomes step, which the map requires.
- **Notes.** Seconds-anchored notes never move; beat-anchored notes and their full contours re-realize through the existing path. Stored events are byte-identical across tempo edits (browser-tested).
- **Playback.** Unchanged (B07-D07, F10): a tempo edit pauses playback and keeps the position in seconds.
- **Existing tests.** The B.02.7 variable-tempo acceptance (exact text, invalid transaction, reset, undo/redo, reload) passes unchanged.

## 4. Decisions and deviations

- **Graph, table and text are all visible**, not switched by a "View: Graph | Points | Exact text" control as the B.07.1 wireframe drew. This follows the accepted B.07.2 D02 deviation: existing tests drive the text editor by ID, and hiding it would need extra steps there (D15). The lane is a switch because it takes vertical space.
- **The lane spans the whole bar** above the four sections, not inside the Tempo column. Only a full-width strip can share the canvas time axis (D17).
- **The first point cannot move in beat or be deleted** (it anchors Start seconds); change Start seconds instead. This keeps every other point's time unambiguous.
- **Lane drags commit on release.** "Shown as an exact fraction in the point table before commit" (D07) is met by updating the table rows live during the drag.
- **Table drafts need Apply; lane gestures commit at once.** Typed edits are previewed and applied deliberately. A drag, an Alt+click or Delete is a single gesture with one undo entry, like canvas editing.
- **Affected events are counts only.** The plan asks for counts and, "where feasible", a ghost projection of the affected selection. Counts are shown for every preview and drag. A canvas ghost of the moved notes is not in this stage.
- **Snap in the lane** uses the active Snap time levels when Snap is on. A target outside the neighbours is ignored and the 1/48 grid is used instead.

## 5. Verification (actual results, this container)

| Layer | Result |
|---|---|
| Workstation unit tests (`node --test apps/workstation/tests/*.test.mjs`) | **Pass**, 129/129 (120 before + 9 new) |
| Package unit tests | **Pass.** xen-music 69/69, xen-audio 63/63, xen-transport 17/17, xen-rhythm 62/62. `persistence-capacity.mjs` passes |
| Core TypeScript (`typecheck`, `build`, vitest) | **Not run:** `node_modules` is absent and package installs are blocked in this container. B.07.4 changes no TypeScript |
| `browser.mjs`, Chromium | **All suites pass**, including "Rhythm tempo passed: point table, exact-text equality, preview/revert, playhead tempo, lane alignment, drag/cancel, add/delete, stale draft, origin, limits, reload, phone", the rail and references suites, B.02.6e and B.02.7 acceptance, evaluation, recovery, XenSound, identity, transform and integrated suites. Run with the Firefox/WebKit loop disabled locally |
| `browser.mjs`, Firefox / WebKit | Not installed here. **CI passes** on all three engines (the new suite printed its pass line three times): [Xen Workstation verification run 47678573484](https://github.com/NickVuci/XenCore/actions/runs/47678573484), with Core verification also green. The first CI run failed in Chromium: the alignment probe held a lane node across a redraw. The probe now reads both playheads in one task (commit `e688d07`) |
| `native-audio-probe.mjs`, `portable.mjs`, release build, render tests | Not run locally; **pass in the same CI run**. No audio, transport or release code changed |
| Lane alignment (R-027) | Lane x(t) equals canvas x(t) within 1 px at the default view, an explicit range, zoom-in, a pan to 0.75–3.25 s, with the tuning rail open, and at 1100×880 |
| Latency, standard fixture (lane off) | Viewport p95 9.7 ms, gesture move p95 7.1 ms, commit p95 13 ms: in line with B.07.3 |
| Lane cost, 4096-point map | Synchronous redraw on zoom, p95: lane off 4.3 ms / lane on 9.3 ms at an 8 s view; lane off 2.7 ms / lane on 11.2 ms at a 400 s view (258 points in view, curve only). Under one frame |

Requirements covered: R-025, R-026, R-027 and R-028, with R-001 to R-024 still green in the suites above.

## 6. Open items

- Owner review of B.07.3 and B.07.4.
- Real-device checks: touch drag on a phone or tablet, screen reader on the lane points, and listening to tempo changes during playback.
- A canvas ghost of the notes a tempo draft would move (plan: "where feasible") is not built.
- This branch predates master's risk-based CI policy (PR #22). Merging master into the branch, or rebasing, is still to be decided before a pull request.

## 7. Next stage

**B.07.5, Temporal identity and anchoring:** the Editing section's explanations and the inspector's stored-beat display (R-029, R-030).
