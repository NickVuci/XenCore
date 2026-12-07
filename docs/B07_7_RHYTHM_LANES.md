# B.07.7 — Rhythm lanes

**Status:** Implemented on branch `claude/rhythm-lanes` (stacked on [B.07.6a](B07_6A_SELECTION_FIX.md), PR #33); awaiting review.
**Date:** 2026-12-06.
**Source:** Rhythm controls UX/UI audit and lane redesign (owner-approved 2026-12-06 with every recommendation; Lock dropped because it meant snapping, which Snap already covers).
**Risk level:** 3 (workstation interaction, shared wiring and a persistence schema extension). **Project schema:** extended with the owner's explicit approval (decision D1, §4).

## 1. The problem

The audit found the rhythm controls hard to use because one grid was split across four places: metre and subdivision in the quick strip (grid `main` only), the grid's shape and per-level View/Snap/Click in References, and its colour, opacity, line and hide in Properties ▸ Guides. Visibility had three overlapping switches. Adding a second rhythm meant typing a grid ID and period, pulse weights and subdivision weights into a form. Time signatures were limited to seven presets, the per-level checkboxes formed a wall (21 boxes for three grids), selections reset on every load, and the form kept the previous grid's values when you selected another (F3, fixed in B.07.6a).

## 2. What changed for the user

The References tab is now **Lanes**. Each grid is one lane:

- **Header:** colour swatch, name, a **time-signature chip** and a **subdivision chip**, then **Show**, **Snap** and **Click** toggles, ⧉ Duplicate and ✕ Remove. A toggle shows *mixed* (dashed) when only some levels are on; clicking it turns every level on, then off.
- **Strip:** the lane's boundaries over the visible time, at the same x as the piano roll (within 1.5 px, browser-tested). Bars are tallest, then groups, beats and subdivisions. **Click a beat** to accent it, again to silence it, again for normal. **Drag the strip** to offset the lane in its own subdivision (or pulse) steps.
- **Chevron:** per-level Show/Snap/Click, named musically (Bar, Beat, Group, Subdivision; other levels keep their ID).
- **Time-signature chip:** *Time signature* (top number 1–32 with − and +, bottom 1, 2, 4, 8 or 16, grouping chips such as 2+2+3 / 2+3+2 / 3+2+2 plus a typed grouping) or *Pulses in a span* (N pulses over a span in beats, with one-click *bar of <lane>*). **Starts at** sets the offset. ♩ stays the beat (B07-D04): 7/8 is a 3.5-beat bar of ½-beat pulses.
- **Subdivision chip:** None, ÷2–÷6, Swing 2:1, or custom whole-number weights (for example 3,2).
- **Swatch:** the lane's name (rename keeps its place, style and choices in one edit), colour, opacity, line style and Reset.
- **Adding lanes:** **+ Time signature** (a copy of the selected lane's signature, opened for editing), **+ Pulses** (a number against a lane's bar adds one lane next to it; a ratio such as 3:2 over a span adds one lane per stream, as before), **Duplicate selected**. The first lane in a project without a tempo map also sets ♩ = 120, as one edit (B07-D13).
- **Master switches** (Guides, Snap time, Metronome) stay in the bar and act on all lanes. When one is off, the matching lane toggles dim but keep their state. When one is on but no lane uses it, it shows a red dot and a tooltip instead of the old warning paragraph.
- **Exact settings** (folded) keeps the exact grid form, Add a level, accents as a list, and shift/rotation. Selecting a lane loads its fields, and a note says what the form cannot express.
- **Tempo lane** button at the top of the stack opens the existing aligned tempo lane.
- **Properties ▸ Guides** now lists tunings only and points to the lanes for rhythm styling.

Every lane edit is one undoable edit with a plain label ("Time signature of lane-3 7/8", "Accent beat 2 of main", "No snap to lane poly2", "Rename lane poly2 to halves"). No lane edit moves a note.

## 3. Controls: before and after

| Before | After |
|---|---|
| Quick strip Metre, Sub (grid `main` only) | Unchanged in the bar for one-click first use; every lane also has its own chips |
| References grid card + 3 checkboxes per level | Lane header toggles; per-level checkboxes under the chevron (same `data-grid-id`/`data-level-id`/`data-rhythm-target` selectors) |
| Polyrhythm + Over (beats) | **+ Pulses** with *against <lane>*; ratio behaviour unchanged (`rhythm-poly-*` IDs kept) |
| Grid editor (Grid ID, Period, Origin, weights) | Exact settings (same IDs; labels Lane ID, Bar length, Offset) |
| Accents, Phase and rotation | Strip clicks and drag; lists remain under Exact settings |
| Properties ▸ Guides rhythm rows | Lane swatch (same `styleControls`, same labels and data) and Show toggle |
| Load fields from grid | **Retired:** selecting a lane loads them |
| Remove named grid (`rhythm-grid-remove`) | **Retired:** ✕ on the lane |
| Main grid by counts (`rhythm-pulses`, `rhythm-divisions`, `rhythm-grid-apply`) | **Retired:** duplicate of the quick metre, which builds the identical grid |
| Preview strip, editor-state line, help paragraph, "No Snap levels" note | **Retired:** the lane strip, the Exact settings summary, toggle tooltips and the dot on an inert master switch |

## 4. Decisions applied

| # | Decision | Implementation |
|---|---|---|
| D1 | Save lane toggles in the project | `guides.rhythm[id].levels` records only choices that differ from the defaults (§5). The session's `rhythmVisible`, `rhythmTargets` and `rhythmClick` are now **derived from the document** after every edit, undo, redo, load and recovery (`syncLaneSelections` in `app.mjs`), replacing `initializeRhythmTargets`. This supersedes B07-D10 for per-level selectors; the master switches, new-event anchor and playback options stay session-only. |
| D2 | Lane names keep grid-ID rules | Rename is one `{kind:'rhythm'}` edit that keeps the lane's position and carries its `guides` entry under the new ID. |
| D3 | Keep master switches | Kept, as "all lanes" switches. |
| D4 | Strips in the Rhythm rail | Each lane's strip uses the plot's measured time area, like the tempo lane (B07-D17). |
| D5 | Retire IDs of removed controls | `rhythm-divisions`, `rhythm-grid-apply`, `rhythm-pulses`, `rhythm-grid-remove`, `rhythm-grid-load`, `rhythm-preview`, `rhythm-preview-note`, `rhythm-editor-state`, `rhythm-target-note` are gone; every other `rhythm-*` ID is kept. |

**Command shape.** The `rhythm` command takes an optional `guides` (as it already took an optional `tempoMap`, B07-D13) so a rename or removal changes the lane and its style/choices in one history entry. Validation is the same `validateGuides`.

**Deviations from the audit's sketch, for simplicity.** Duplicate and Remove are small icon buttons on the lane rather than a ⋯ menu (one click instead of two). The quick strip's Metre/Sub still edit `main`, because the rail is often collapsed and first use stays one click. The tempo lane is opened by a button at the top of the stack rather than drawn as a lane row; its exact editors stay in the Tempo tab. Strip accents and drags are pointer gestures; the keyboard path is Exact settings (accents list, shift), which is unchanged. The exact tempo text keeps its `0/1 120/1 step` form (tests assert it); only Start seconds drops a `/1`.

## 5. Schema extension

```json
"guides": {"rhythm": {"poly2": {"line": "dotted", "levels": {"cycle": {"snap": false}, "pulse": {"snap": false}}}}}
```

`levels` is valid for rhythm entries only; each record holds `show`, `snap` and/or `click` booleans; empty records and an all-default section are dropped, so a project that keeps the defaults is byte-identical to before. Files with `levels` do not open in builds before B.07.7. Details: [GUIDES_STYLING.md](GUIDES_STYLING.md).

## 6. Files

| File | Change |
|---|---|
| `apps/workstation/rhythm-lanes-model.mjs` | **New.** Pure model: read a grid as a signature or pulses-in-span, build lanes with existing constructors only (byte-identical to every quick preset), default groupings, lane edits, accents cycle, drag steps, add/rename/remove, and Show/Snap/Click derivation and changes. |
| `apps/workstation/rhythm-references.mjs` | Rewritten as the Lanes section: lane rows, popovers, aligned strips, add-lane row, Exact settings. |
| `apps/workstation/guides-document.mjs` | `levels` validation for rhythm entries. |
| `apps/workstation/native-canvas-edit.mjs` | Optional `guides` on the `rhythm` command. |
| `apps/workstation/guides-panel.mjs` | `styleControls` and `guideColor` exported and shared; rhythm rows replaced by a pointer to the lanes. |
| `apps/workstation/app.mjs` | Selectors derived from the document; lane choices and styles as undoable guides edits; strips redrawn with the view. |
| `apps/workstation/index.html`, `style.css` | Lanes section markup and styles. |
| `apps/workstation/rhythm-editing-model.mjs` | Two hints now say "under Lanes". |
| `scripts/ci-plan.mjs` | `rhythm-lanes-model` added to the isolated workstation modules. |
| Tests | New `rhythm-lanes.test.mjs` (8 tests). `rhythm-references-browser.mjs` rewritten for lanes, keeping every earlier check. `browser.mjs`, `rhythm-rail-browser.mjs`, `rhythm-editing-browser.mjs`, `guides-browser.mjs`, `rhythm-editing.test.mjs` and `rhythm-rail-helpers.mjs` updated as below. |

**Test changes.** No musical assertion was removed. Changes follow the new behaviour: tests open a lane's levels or Exact settings before using them; four retired IDs left the B07-D15 ID audit; the quick metre replaces "Main grid by counts" (same grid); per-level choices are now undoable edits saved in the file, so two undo chains gained the extra steps and five whole-file comparisons after `only(...)` compare everything except `guides` and then assert the saved choices exactly; recovery is checked to keep them. Two hint strings changed from "References" to "Lanes".

## 7. Verification (local, Chromium only)

| Check | Result |
|---|---|
| `node --test 'apps/workstation/tests/*.test.mjs'` | 157/157 pass |
| `node --test scripts/ci-plan.test.mjs` | 10/10 pass |
| `apps/workstation/tests/browser.mjs` (full workstation browser suite, `XEN_BROWSERS=chromium`) | Pass (exit 0), including rhythm rail, lanes, tempo, editing, snap audit, guides, evaluation, identity, transform, integrated workflows and the B.02.6e/B.02.7 acceptance cases |
| `apps/workstation/tests/portable.mjs` after `release:workstation` | Pass (4 portable offline checks) |
| `persistence-capacity.mjs` | Pass |
| Screenshots | `docs/b07/b077/` (desktop 1440 lanes and signature popover; phone 390, no horizontal overflow) |

**Not run locally:** ESLint and TypeScript (not installed; no network for `npm ci`), Firefox and WebKit, XenSound browsers and renders. CI's Level 3 gate runs them. Physical-device and listening acceptance are not inferred.

## 8. Review fixes (PR #34)

Commit `153c005` on this branch addressed the Codex and Copilot review points. A second commit adds an extra review pass to the browser test and two small cancellation hooks.

| Review point | Fix |
|---|---|
| After a chip edit, Exact settings still held the old grid, so Replace could restore it | The rail tracks which lane and grid object the fields hold. It reloads them, with accents and the loss note, when that grid changes: chips, strip, undo, redo or load. Typed drafts survive edits to other lanes. A signature or subdivision popover closes when its lane becomes custom. |
| Renaming through the swatch kept the previous lane's fields | Rename selects the renamed lane through `select()`, which loads its fields. |
| Accent clicks enumerated the whole timeline and could hit the 4,096-guide limit | The clicked boundary is resolved with `nearestReferenceGuide` at its exact beat and checked against the accent level. Errors go to the normal message line. |
| An older `hidden: true` read as Show on | A whole-grid hide means Show off for every level in both the lane state and the derived selectors. Editing Show turns it into per-level choices first, so showing one level keeps the others hidden. |
| Popover edits rebuilt the controls and lost keyboard focus | Focus returns to the matching rebuilt control. Escape still closes the popover. |
| Escape did not reliably cancel a strip drag | A drag registers a capturing Escape listener. It cancels without committing and stops the rail from collapsing. Pointer capture is released, and lost capture also cancels. Rail and tempo-lane layout changes and project replacement cancel an active drag too. |
| Strips stayed empty after an edit made from another tab | The Lanes list and strips are not rebuilt while the section is hidden. The rail reports section changes, and Lanes re-renders and redraws whenever it shows. |

**Tests.** `rhythm-lanes.test.mjs` covers the legacy hide. `rhythm-references-browser.mjs` checks each fix inline and adds a separate review pass with these cases:
- chip edits, undo and swatch rename reload the fields, and drafts survive
- Escape cancels a drag without collapsing the rail
- the strip spacing follows a tempo change made from the Tempo tab
- keyboard focus is kept
- accent clicks work on a 256-pulse lane in a 64-second view at ♩ = 60 (the old lookup threw here)
- a legacy-hide file opens with Show off and clears the flag when turned on

Local results: 157/157 unit tests and the full workstation browser suite pass (Chromium).
