# B.07.6 — Rhythmic editing: snap and quantize audit

**Status:** Implemented on branch `claude/magical-curie-agmnme`; awaiting owner review. No pull request has been opened.
**Date:** 2026-12-06.
**Builds on:** [B.07.5](B07_5_RHYTHM_EDITING.md) (awaiting review).
**Specification:** [B07_1_XEN_RHYTHM_SPECIFICATION.md](B07_1_XEN_RHYTHM_SPECIFICATION.md), §7.3 stage 6: "snap/quantize behaviour audit within the rail; no new transforms" (class I, B07-D09), requirement R-031. Plan: [B07_XEN_RHYTHM_UI_PLAN.md](B07_XEN_RHYTHM_UI_PLAN.md) §5, B.07.6 (R-050 to R-055).
**Project schema:** unchanged. **No editing behaviour changed.** No defect was found, so this stage adds tests, one read-out line and this record.

## 1. What changed for the user

- The **Editing** section has a new line naming both snaps, which are independent:
  - "Time snaps to main cycle and main pulse · pitch snaps to 12 tonal targets."
  - "Time snap off · pitch snap off."
  - It also flags the two inert cases: "Time snap on, but no level is ticked for Snap" and "pitch snap on, but no tonal target is selected".

Everything else in this stage is verification.

## 2. Audit matrix

"New" means a test added in this stage. "Existing" tests ran unchanged and passed.

| # | Behaviour audited | Result | Evidence |
|---|---|---|---|
| A1 | **Draw**, four combinations of time snap × pitch snap: the axis not snapped equals the both-off value exactly; time lands on the nearest pulse (start and end), pitch on a drawn tonal guide | Pass | New browser `rhythm-snap-browser.mjs` (real canvas, 12-EDO on C4, 4/4 at ♩ = 60) |
| A2 | **Move**, four combinations: same property; length kept under time snap; curve shape kept under pitch snap | Pass | New browser (canvas drag) and new unit `rhythm-snap-audit.test.mjs` (group of two, literal values: onset 0.77 s → 1 s; anchor pitch 6070.6 → 6100, shape +150 kept) |
| A3 | Vertical-only and horizontal-only drags never touch the other axis | Pass | New unit (exact command objects) |
| A4 | Beat-anchored move with time snap lands on an exact guide beat (`3/1`), and length in beats and knots are kept | Pass | New unit; existing `native-coordinator` "native rhythm snapping uses captured exact guide …" |
| A5 | Resize changes time only; pitch is unchanged in any pitch mode; snapped edges are exact | Pass | New unit; existing `canvas-host.test` "exact guide resize …", B.02.6e case 10 |
| A6 | Group quantize is one common translation: spacing, durations and curve shapes kept, other notes untouched, no per-note or per-knot rounding | Pass | New unit (literal: 0.3 s → 0); existing B.02.6e case 11, `integrated-oracle` |
| A7 | Snap targets are the **Snap** selection, independent of **View**: hidden levels still snap, unticked levels never do | Pass | Existing B.02.6e case 4 ("snap to hidden qualified pulse only"), `rhythm-references-browser` (density hides guides, snap unchanged) |
| A8 | Precedence at coincidences and ties: nearest by exact elapsed distance; ties go to the earlier guide | Pass | Existing `xen-rhythm` "bounded snapping … respects direction and ties"; new browser editing case (beat 1/2 → 0) |
| A9 | Exact guide capture: a snapped gesture stores the guide's exact beat, not an inverse of its seconds | Pass | Existing `canvas-host.test` (guideBeats), `native-coordinator`; new unit A4 |
| A10 | Mixed-anchor groups: moving in time is refused with a reason; quantize is disabled with a reason | Pass | Existing `canvas-host.test` "same temporal-anchor"; B.07.5 reasons |
| A11 | Stale and cancelled gestures: a layout change, Escape or a tempo edit during a gesture commits nothing | Pass | Existing `rhythm-rail-browser` R-014, B.07.4 lane cancel, `transform-host-browser` stale previews |
| A12 | Pitch identities, sound assignments and expression survive time edits | Pass | Existing `canvas-host.test` (bound identity kept through move and resize), `integrated-oracle`, sound suites |
| A13 | Bulk or destructive rhythm operations needing preview/commit | None found | Quantize and anchor conversion are single undoable edits whose effect is stated beforehand (B.07.5). Tempo drafts already preview (B.07.4) |

## 3. Observations (no change made)

- **Quantize did not depend on the Snap time switch.** It used the ticked Snap levels even when Snap time was off. The owner decided to change this; see §8.
- **Move undo label.** A move is labelled "Move event" or "Move selection" depending on the selection, in every snap mode. Tests accept either.
- **No transformation was added** (D09). CA-11 (start/end/duration quantize, scaling, per-knot anchoring) and snap direction or tie choice (CS-08) remain out of scope.

## 4. Files

| File | Change |
|---|---|
| `apps/workstation/rhythm-editing-model.mjs` | `snapState` read-out |
| `apps/workstation/app.mjs` | Fills `#rhythm-snap-state` from the rail view and session settings |
| `apps/workstation/index.html` | `#rhythm-snap-state` in the Editing section |
| `apps/workstation/tests/rhythm-snap-audit.test.mjs` | **New**, 6 unit tests |
| `apps/workstation/tests/rhythm-snap-browser.mjs` | **New** browser suite, registered in `browser.mjs` for every engine |

## 5. Verification (actual results, this container)

| Layer | Result |
|---|---|
| Workstation unit tests | **Pass**, 140/140 (134 + 6 new) |
| `browser.mjs`, Chromium | **All suites pass**, including "Rhythm snap audit passed: draw and move in four time/pitch snap combinations, unaffected axis exact, snap state line" and the B.02.6e and B.02.7 acceptance runs. Run with the Firefox/WebKit loop disabled locally |
| Firefox / WebKit, audio probe, portable, release | Not installed here; **pass in CI** (§6) |
| Latency, standard fixture | Viewport p95 8.8 ms: unchanged |

Requirements covered: R-031, and the snapping half of R-029.

## 6. CI

Commit `fcf7db4`: **Xen Workstation verification passed** on Chromium, Firefox and WebKit (the new suite printed its pass line three times), including the native audio probe, release build and portable checks: [run 47685587763](https://github.com/NickVuci/XenCore/actions/runs/47685587763). **Core verification passed**: [run 47685587757](https://github.com/NickVuci/XenCore/actions/runs/47685587757).

## 8. Follow-up (owner requests, 2026-12-06)

These two changes alter accepted behaviour at the owner's request. They are recorded here rather than as silent fixes.

**Cell snapping for drawing.** Reported problems: the drawn note and the guides did not line up with the mouse, and clicking right of a cell's middle filled the next cell. Pointer geometry was measured and is exact: a drag starting on a guide's drawn x stores that guide's time, to 1e-15 s. The cause was the policy: the onset snapped to the *nearest* guide, so any point past a cell's middle jumped to the next guide.
- With Snap time on, a **click** fills the cell under the pointer: onset at the guide at or before the pointer, end at the guide after it.
- **Dragging right** extends to the end of the cell under the pointer. **Dragging left** starts at the pointer's cell and keeps the onset cell.
- **Curves** use the same onset and end their last point at the end of the pointer's cell.
- While the Note or Curve tool hovers with Snap time on, the cell a click would fill is **highlighted**.
- **Move and resize** keep nearest-guide snapping, which is the expected behaviour for dragging an existing note or edge.

Four expectations in `tests/browser.mjs` encoded the old nearest-onset rule, and were updated to the requested behaviour (with comments saying so):
- a drag from 0.43 to 0.8 s now gives 0.25–1 s instead of 0.5–0.75 s;
- two curves now give 2.0–2.75 s and 2.25–3.0 s instead of 2.0–2.5 s and 2.5–3.0 s;
- a tap at 3.42 s now gives 3.25–3.5 s instead of 3.5–3.75 s.
The beat-anchored draws in the same file land on the same beats as before. The new browser test checks clicks at 2.2, 2.5 and 2.8 s (all fill 2–3 s), the hover highlight and a leftward drag (3.6 → 1.3 s fills 1–4 s).

**Quantize follows Snap time.** With the switch off, Quantize group onset is disabled with the reason "Quantize follows Snap time: turn on Snap time in the Rhythm bar." One existing browser step now turns Snap time on before quantizing; its assertions are unchanged.

## 7. Next stage

**B.07.7, Metronome and rhythmic audition:** the Metronome section, with click stream labels that match the audio (R-032). It uses the existing click engine only (D11).
