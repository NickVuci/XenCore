# B.07.2 — Rhythm bar: native bottom rail and essential controls

**Status:** Implemented on branch `claude/magical-curie-agmnme` and accepted by the owner on 2026-12-06, including the D02 deviation. No pull request has been opened. Next: [B.07.3](B07_3_RHYTHM_REFERENCES.md).
**Date:** 2026-12-06.
**Baseline:** master `4d90731` (the same baseline as [B.07.1](B07_1_XEN_RHYTHM_SPECIFICATION.md)).
**Specification:** [B07_1_XEN_RHYTHM_SPECIFICATION.md](B07_1_XEN_RHYTHM_SPECIFICATION.md), approved with the recommended defaults. Scope is §7.3, stage 2.
**Project schema:** unchanged. Saved files, recovery records and history entries carry no new keys.

## 1. What changed for the user

- The Rhythm controls have moved out of Properties ▸ Rhythm into a **Rhythm bar** docked under the piano roll. It spans the canvas width and starts collapsed (B07-D01, D03).
- The collapsed bar always shows:
  - a **summary chip**, for example `4/4 ÷3 · ♩ = 120`, `6/8 + 1 grid (off) · ♩ = 120.5`, `Free time · Variable tempo`;
  - **♩ =** (exact tempo) with **Set**;
  - **Metre**: Free, 2/4, 3/4, 4/4, 5/4, 6/8, 7/8, plus a read-only *Custom* entry;
  - **Sub** (subdivision): None, ÷2, ÷3, ÷4, Swing 2:1;
  - a felt-pulse hint for compound metres (`♩. = 80`);
  - three independent switches: **Guides**, **Snap time** and **Metronome**.
- **Expanding** the bar (click the chip, or press **R**) shows four sections: References, Tempo, Editing and Metronome.
  - They contain every control that the old Properties panel had, with the same element IDs.
  - A section navigator scrolls to a section and focuses it; ←/→/Home/End move between section buttons.
  - Escape collapses the bar and returns focus to the chip.
- **Resize:** drag the handle on the top edge, or use ↑/↓ (16 px steps), PageUp/PageDown or Home/End. The height is clamped to 140 px … min(420 px, 50 vh). The canvas keeps at least max(240 px, 40 vh).
- **Phones** (≤ 600 px wide): the expanded bar becomes a bottom sheet (at most 70 vh, or 60 vh in short landscape). The canvas stays visible above it.
- **First metre in a project without tempo:** choosing a metre sets ♩ = (the entered tempo, default 120) and grid `main` as **one** undoable edit, labelled "Set main grid" (B07-D13). Guides and Snap switch on if all three switches were off.
- **Replacing a variable tempo map** with a constant tempo now asks first ("Replace the N-point tempo map with ♩ = X?"), with Apply and Cancel inline (B07-D21).
- A **custom `main` grid** is never overwritten by a preset without a confirmation that names its levels. Other named grids are never touched.
- **Free** does not edit the document. It turns Guides, Snap and Metronome off; the grids and tempo map stay.
- Tempo input accepts `120`, `120.5` or `241/2`, and the value is stored exactly (`241/2`).
  - Invalid input keeps the draft, marks the field `aria-invalid` and shows the reason. The document is not changed.
  - Escape in the field restores the stored value.
- The keyboard shortcut list now includes "Rhythm panel: R". R is ignored while typing in a field.

## 2. Approved decisions implemented

| Decision | Implementation |
|---|---|
| D01/D03 docked bottom rail, collapsed by default | `#rhythm-panel.rhythm-rail` is the fourth row of `.canvas-layout`, spanning all columns |
| D02 sections | **Deviation, see §4** |
| D04 quick strip | Tempo, Metre, Sub, Guides/Snap/Metronome in the collapsed header |
| D13 atomic first metre | `{kind:'rhythm'}` takes an optional `tempoMap`. It is a no-op when canonically identical, and a missing or invalid map is rejected through the existing bounded validators |
| D14 view state | `rhythm-rail-model.mjs` `DEFAULT_VIEW` / `reconcileView`. Guides, Snap, Click, new-event anchor, coincidence, click-only and click end are owned by the rail. They are not persisted and not in history, and are reconciled after undo, load and recovery |
| D15 test compatibility | All 36 original `rhythm-*` IDs exist exactly once. Tests open the bar with one helper, `openRhythmRail` |
| D19 metre table | `METRES` / `SUBDIVISIONS`. Even metres reproduce the old *Set main grid* construction exactly, so existing `main` grids are recognised as presets |
| D21 variable-map confirmation | `planTempo(...).confirm`, inline confirm bar, Escape cancels |

## 3. Files

| File | Change |
|---|---|
| `apps/workstation/rhythm-rail-model.mjs` | **New, pure.** Presets, `readMain`, exact number parsing and compact formatting, `planTempo`, `planMetre`, summary and state text, felt pulse, view-state defaults and reconciliation, rail-height clamp |
| `apps/workstation/rhythm-rail.mjs` | **New.** DOM controller: expand/collapse, resize, keyboard, confirm flow, quick strip, view-state inputs, rendering |
| `apps/workstation/index.html` | Rhythm `<details>` removed from Properties. New `<section id="rhythm-panel">` under the canvas holding the same controls (IDs unchanged) plus the bar's own controls. Shortcut list updated |
| `apps/workstation/style.css` | Rail layout, sections, coarse-pointer sizes, ≤ 1000 px stacking, ≤ 600 px bottom sheet, reduced motion |
| `apps/workstation/app.mjs` | Reads guide, snap, click, anchor and click-end state from the rail's view. The old per-checkbox listeners are replaced by one `rhythmFunctionChanged` path with the same side effects (gesture abort, playback stop, redraw). Adds the R shortcut. Shows the reason when anchor and quantize controls are disabled |
| `apps/workstation/native-canvas-edit.mjs` | `rhythm` command accepts an optional `tempoMap` (D13) |
| `apps/workstation/evaluation/catalogue.mjs` | Two Testing Centre hints now point to the Rhythm bar. IDs and checkpoints are unchanged |
| `apps/workstation/README.md` | Rhythm bar paragraph |
| `apps/workstation/tests/rhythm-rail.test.mjs` | **New**, 10 unit tests |
| `apps/workstation/tests/rhythm-rail-browser.mjs`, `rhythm-rail-helpers.mjs` | **New** browser suite (wired into `browser.mjs` after the tuning rail) and the opener helper |
| `tests/browser.mjs`, `native-canvas-browser.mjs`, `evaluation-browser.mjs` | Opener sites now use `openRhythmRail`. `native-canvas-browser.mjs` also accepts the D21 confirmation, because its fixture has a nonlinear tempo map. No assertion was weakened or removed |
| `docs/b07/after/` | After screenshots, geometry and paired latency runs |

## 4. Deviation from the specification

**D02 tabs → all sections visible with a section navigator.** The specification drew References, Tempo, Editing and Metronome as mutually exclusive tabs. In B.07.2 the expanded bar shows all four at once: as columns on desktop, and stacked at ≤ 1000 px or in the phone sheet. The navigator buttons scroll to a section and focus it.

Why:
- Every existing browser test drives these controls directly by ID, in arbitrary order.
- With exclusive tabs, each of those ~26 call sites would need a tab switch inserted. That goes beyond the single-opener change D15 allows.

The navigator already has the tab keyboard model (arrow keys, Home/End), so switching to true tabs in B.07.3 (when the References section is rebuilt) only means hiding the inactive sections. **The owner accepted this deviation on 2026-12-06.**

## 5. Semantics preserved

- **Tempo, grids and events:** tempo maps, grids and events go through the same coordinator commands (`tempo`, `rhythm`), revision-bound plans and single history. No event, anchor, pitch identity, contour knot or sound assignment is touched by a rhythm-bar edit.
  - Unit tests check this byte for byte: metre change, other grids, events, tempo map.
- **Exactness:** displayed numbers are compact (`120.5`), stored values stay exact (`241/2`). Nothing is rounded on the way in.
- **No-op edits** (the same preset, or the same tempo) create no history entry.
- **Persistence:** saved JSON top-level keys are still `format, pitchContext, music, rhythm`. No view key appears in the file. Recovery and load reset the view (Click-only off, functions re-derived from the document).
- **Metronome:** click-only, coincidence and end time behave as before and use the same playback stop and redraw paths.

## 6. Verification (actual results, this container)

| Layer | Result |
|---|---|
| `npm run verify -- --unit` | **Pass.** Core 359/359 (twice), xen-music 69/69, xen-audio 63/63, xen-transport 17/17, xen-rhythm 60/60, workstation 114/114 (including the 10 new rhythm-rail tests), persistence-capacity pass |
| `browser.mjs`, Chromium | **All suites pass**, including the new "Rhythm rail passed: docked collapsed default, ID audit, atomic first metre, presets, exact tempo, invalid draft, view-only toggle/resize, keyboard, gesture abort, variable-map confirmation, custom main protection, free time, focus mode, viewport matrix", the tuning rail, native canvas, evaluation, recovery, XenSound, identity, transform and integrated suites |
| `browser.mjs`, Firefox / WebKit | **Not run locally:** those browsers are not installed in this container. CI runs them |
| `native-audio-probe.mjs` | Not run locally, same reason |
| Viewport matrix | 1280×900, 1024×768, 390×844, 844×390: no horizontal overflow; canvas minimum held |
| Latency (R-010) | Paired same-session runs (`docs/b07/after/interaction-latency-chromium.json`). Viewport p95 9.0–9.9 ms (master) vs 10.4–10.7 ms (B.07.2), about +10 %, inside the 25 % limit and under 16.7 ms. Gesture move, commit and retune are unchanged within noise. No frame misses |

Requirements covered: R-011 to R-020, plus R-001 to R-010 through the unchanged suites.

## 7. Open items and known limits

- Firefox, WebKit and physical-device checks (touch, screen reader, listening) are still to do in CI and by the owner.
- The ♩ glyph falls back to a system font in some environments, so its spacing in the chip and quick strip can look wide. This is cosmetic; it can be revisited with the B.07.3 typography pass.
- The legacy *Pulses per cycle / Divisions per pulse* form in References still shows its own defaults and does not mirror the quick-strip preset. B.07.3 replaces it with the grid list.
- PR #18 and branch `claude/relaxed-hopper-qfhajb` are still open; they need an explicit decision.

## 8. Next stage

**B.07.3, References:** grid list, per-level View/Snap/Click rows, duplicate and polyrhythm helpers, guide hierarchy and density, and the alignment read-out (R-021 to R-024). It is ready to start once this record is accepted, including the D02 deviation decision.
