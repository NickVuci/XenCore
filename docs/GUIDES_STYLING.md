# Guides: blank piano roll, styling and several guides together

**Status:** Implemented on branch `claude/guide-styling`; awaiting owner review.
**Date:** 2026-12-06.
**Owner decisions (2026-12-06):**
- **Off by default:** the background seconds and Hz lines only. Tuning guides still appear once a tuning is chosen; rhythm guides still follow the Rhythm bar's Guides switch; axis numbers stay.
- **Editable per rhythm grid and per tuning:** colour, opacity and line style.
- **Storage:** styles and shown/hidden choices are saved **in the project file**. This is an approved, backward-compatible schema addition (§2).
- **Several guides together:** several rhythm grids and several tunings are drawn at the same time, each in its own colour.

## 1. What changed for the user

- **Blank by default.** A new or loaded project draws no background grid. **Grid lines** in the Rhythm bar turns the seconds and Hz lines on. The time and Hz numbers on the axes are always shown.
- **Tunings and colours** (in the Tuning rail, since the Properties menu was retired) has one row per tuning; rhythm lanes are styled from their swatch in the Rhythm rail. Each row has:
  - **show/hide**, **colour**, **opacity** (5–100 %), **line** (Default, Solid, Dashed or Dotted) and **Reset**.
  - Rhythm opacity is applied at the cycle level; finer levels stay proportionally lighter, so the hierarchy is kept. A root line in a tuning is drawn a little stronger than the rest.
  - Added tunings also have **Snap**, on when the tuning is added.
- **Distinct default colours.** The first grid and the first tuning keep the theme accent. Later ones get colours from a fixed palette; tunings start half-way round it, so a second grid and a second tuning never share a colour. Later grids keep their alternate dash as well (B07-D18), so colour is never the only cue.
- **Several tunings at once.** **Add** (under Tunings and colours) creates another tuning guide, either equal divisions (for example 19) or just ratios, with any period, and draws it with the others.
  - It uses the Tuning panel's root, or the first root, or a new root at C4.
  - It never touches the Tuning panel's own tuning or scale.
  - **Remove** deletes an added tuning. If notes are bound to it, the panel points to Advanced tonal references, which handles their dependencies.
  - The Tuning panel's tuning and scale are styled as one guide.
- **Every change is one undo step** with a plain label ("Colour of grid main", "Hide tuning tuning", "Add tuning guide edo19").
- **Hiding a guide only stops drawing it.** Snapping, metronome clicks and snap targets are unchanged. The browser test checks this by drawing the same note with its grid shown and hidden.

## 2. Project file (schema addition)

An optional top-level `guides` object, written only when it differs from the defaults, so a project without styles is byte-identical to before:

```json
"guides": {
  "grid": true,
  "rhythm": {"main": {"color": "#c0392b", "opacity": 0.5, "line": "dotted"}},
  "tonal":  {"edo19": {"line": "dashed"}, "tuning": {"hidden": true}}
}
```

Validation (`apps/workstation/guides-document.mjs`):
- **Strict fields.** `color` is `#rrggbb`; `opacity` is 0.05–1; `line` is solid, dashed or dotted; `hidden` may only be `true`.
- **Canonical form.** Keys are sorted, empty styles are dropped, and an all-default section becomes absent.
- **Limits.** At most 256 entries per kind; IDs of 1–128 characters.
- **Stale IDs.** Styles for grids or tunings that no longer exist are tolerated on load (they are harmless) and pruned on the next guides edit.

**Compatibility.** Older builds reject a file that has a `guides` key, as they already do for any unknown key. Files without styles open everywhere.

**B.07.7d extension (owner approved 2026-12-06, rhythm lanes decision D1).** A rhythm entry may also hold `levels`, the lane's Show/Snap/Click choices per level, recorded only where they differ from the defaults (every level drawn and snapped; cycle and pulse levels clicked):

```json
"rhythm": {"poly2": {"line": "dotted", "levels": {"cycle": {"snap": false}, "pulse": {"snap": false}}}}
```

Each choice is `true` or `false`; unknown keys are rejected and empty records canonicalise away, so a project that keeps the defaults writes nothing new. `levels` is valid for rhythm entries only. A file with `levels` does not open in builds before B.07.7d. The session's drawing, snapping and click selectors are derived from these choices after every edit, undo, redo, load and recovery. Rhythm lanes are now styled from their swatch in the Rhythm rail; the Guides panel lists tunings and points to the lanes. See [B.07.7](B07_7_RHYTHM_LANES.md).

Display only: guides never change music, rhythm, tuning or sound. Every document edit carries the section through: canvas edits, tempo and rhythm commands, tonal commits, undo and redo, recovery, save and load.

## 3. Files

| File | Change |
|---|---|
| `apps/workstation/guides-document.mjs` | **New.** Validation, defaults, `withGuideChange`, effective style and palette, tonal style keys |
| `apps/workstation/guides-panel.mjs` | **New.** Guides panel controller |
| `apps/workstation/pitch-document.mjs`, `pitch-envelope.mjs` | Optional `guides` in the document and codec |
| `apps/workstation/pitch-workstation-session.mjs` | `editGuides(transform,label)`, one history entry (like `editSound`) |
| `apps/workstation/native-canvas-edit.mjs` | Carries `guides` through native edits |
| `apps/workstation/tuning-rail-model.mjs` | `planExtraTuning`; `tuningSpec` takes a reference ID |
| `apps/workstation/app.mjs` | Grid lines on request; per-guide style, hidden filtering and default palette in `drawGrid`; panel wiring |
| `apps/workstation/index.html`, `style.css` | Guides panel |
| `apps/workstation/tests/guides-document.test.mjs` | **New**, 5 unit tests |
| `apps/workstation/tests/guides-browser.mjs` | **New** browser suite, registered for every engine |
| `apps/workstation/tests/rhythm-tempo-browser.mjs` | Repair of a post-merge master test (§4) |
| `apps/workstation/tests/portable.mjs` | Startup check expects a blank grid by default |

## 4. Repair of a failing master test

Master's last XenCore CI run (`078ce52`) failed in the Workstation browser job. A follow-up commit on PR #23 (`3c47a26`) added a lane test that focused a draft point by `data-point-index` and pressed Delete. The merged implementation draws draft points as a non-interactive preview without a committed index, which was itself the fix for that review finding. The test now:
- asserts that no committed-index point exists while a draft is shown, so there is nothing to Delete;
- drags the preview point;
- tries Alt+click on the lane;
- checks that the document is unchanged.

Its intent (no lane edit can apply a draft index to the committed map) is kept and asserted.

## 5. Verification (actual results, this container)

| Layer | Result |
|---|---|
| Workstation unit tests | **Pass**, 149/149 (144 + 5 new) |
| `browser.mjs`, Chromium | **All suites pass**, including "Guides passed: blank by default, grid lines, several grids and tunings with distinct colours, colour/opacity/line, hide without changing snap, reset, add/remove tuning, save/reload, undo", the tempo suite with the repaired step, the B.02/B.03/B.07 acceptance runs and the persistence suites. Run with the Firefox/WebKit loop disabled locally |
| Firefox / WebKit, portable | **Pass in CI** on PR #24: [XenCore CI run 47697756280](https://github.com/NickVuci/XenCore/actions/runs/47697756280). The new suite printed its pass line on all three engines. The first run failed only in `portable.mjs`, whose startup check asserted that background grid lines exist; it now checks the axis ticks and that no background line is drawn |
| Latency | Viewport p95 7.8 ms (no background lines by default) |

## 5a. Review follow-up (PR #24)

**Undo and redo of tuning guides.** Tonal visibility is a session setting outside history. After Add, then Undo, then Redo (or an undone Remove), the tuning came back with none of its notes visible, so nothing was drawn. The Guides panel now does what the Tuning panel does for its own tuning: when a context change brings back a reference that was absent before and has no visible notes, it shows all of them.
- The check runs after any other editor has set visibility, so Advanced tonal references (which shows new references itself) never gets duplicates.
- Whole-project loads are left alone.
- A tuning hidden note by note in Advanced tonal references stays hidden while it exists.

The browser test covers an undone Remove and an Add → Undo → Redo. It fails without the fix.

## 6. Open items

- Owner review, and checking the colours in the dark theme on a real screen.
- Snap targets for an added tuning are chosen in Advanced tonal references, as for any extra reference. A one-click "snap to this tuning" could come later.
