# B.07.5 — Editing: temporal identity and anchoring explained

**Status:** Implemented on branch `claude/magical-curie-agmnme`; awaiting owner review. No pull request has been opened.
**Date:** 2026-12-06.
**Builds on:** [B.07.4](B07_4_RHYTHM_TEMPO.md) (awaiting review).
**Specification:** [B07_1_XEN_RHYTHM_SPECIFICATION.md](B07_1_XEN_RHYTHM_SPECIFICATION.md), §7.3 stage 5: CA-01 to CA-10, B07-D20 and B07-D22; requirements R-029 and R-030. Plan: [B07_XEN_RHYTHM_UI_PLAN.md](B07_XEN_RHYTHM_UI_PLAN.md) §5, B.07.5 (R-040 to R-045).
**Project schema:** unchanged. **No new command, anchor type or conversion mode.** The existing `convert-time` (numerical) and `move-rhythm` commands are reused unchanged; exact conversion stays deferred (D20).

## 1. What changed for the user

- **New events** (Editing section) now says what the choice means: "New notes are anchored to seconds: they stay put when the tempo changes", or "… to beats: they follow tempo changes". Without a tempo it says new notes stay in seconds until the project has one.
  - When Beats is chosen, the collapsed Rhythm bar shows a **New notes: beats** chip (CA-01). Clicking it opens Editing and focuses the choice.
- **Selection** states the anchors explicitly:
  - "No selection";
  - "2 notes · mixed anchors (1 seconds, 1 beats)";
  - "1 note · beats: follows the tempo. Stored: beat 3 + 1/2, length 1 beat".
- **Each action carries its own line** under its button:
  - Disabled, the line gives the reason:
    - "Already anchored to beats."
    - "Set a tempo first: beat positions need a tempo map."
    - "1 note is bound to a pitch identity and keeps its time anchor. Detach it under Pitch identity first, or select only free notes."
    - "Mixed anchors: anchor the selection to one type before quantizing."
    - "Quantize needs a grid: …" or "Quantize needs a Snap level: tick Snap on a level under References."
  - Enabled, it gives the consequence:
    - "1 note will follow tempo changes. Their current timing is kept (numerical conversion)."
    - Quantize: the group moves as one so its earliest onset lands on the nearest snap guide; spacing and curve shapes are kept.
- **Inspector (D22):** under the seconds fields, a read-only line shows what is stored:
  - beat notes: "Stored: beat 3 + 1/2, length 1 beat. Follows the tempo; the seconds above are evaluated from the tempo map."
  - seconds notes: "Stored: seconds. Stays in place when the tempo changes."
  Editing still happens in seconds, exactly as before.
- **Multi-selection summary** in Properties ends with the anchor mix, for example "· 1 seconds, 1 beats".

## 2. Files

| File | Change |
|---|---|
| `apps/workstation/rhythm-editing-model.mjs` | **New, pure.** `editingState` (enablement, reason or effect per action, state line), `storedTimeText`, `mixedBeat` (exact mixed numbers, signed), `anchorSummary`, `newAnchorText` |
| `apps/workstation/app.mjs` | `syncRhythmSelection` uses the model (same rules as before). Inspector stored-time line; anchor mix in the selection summary; help refresh when New events changes |
| `apps/workstation/rhythm-rail.mjs` | New-notes chip: shown when New events is Beats and a tempo map exists; it opens Editing |
| `apps/workstation/index.html` | Editing section rebuilt around the existing IDs (`rhythm-new-anchor`, `rhythm-anchor-state`, `rhythm-beats`, `rhythm-seconds`, `rhythm-quantize`, `rhythm-editing-reason`). New: `rhythm-new-anchor-help`, `rhythm-beats-note`, `rhythm-seconds-note`, `rhythm-quantize-note` (each linked with `aria-describedby`), `rhythm-anchor-chip`, `event-stored` |
| `apps/workstation/style.css` | Action rows, chip, inspector line |
| `apps/workstation/README.md` | Editing paragraph |
| `apps/workstation/tests/rhythm-editing.test.mjs` | **New**, 5 unit tests |
| `apps/workstation/tests/rhythm-editing-browser.mjs` | **New** browser suite, registered in `browser.mjs` for every engine |
| `docs/b07/b075/` | Desktop and phone screenshots of the Editing section with a mixed selection |

No existing test was changed.

## 3. Semantics preserved

- **Enablement is unchanged.** A unit test compares `editingState` with an independent copy of the pre-B.07.5 rules over every combination: selection (none, seconds, beats, mixed) × tempo map (with, without) × grids (0, 1) × snap levels (0, 2) × pitch-bound subsets (none, the seconds note, the beat note, both). That is 128 cases, all equal, and every action has a non-empty explanation in every case.
- **The restrictions stay** (F9): pitch-identity-bound notes keep their time anchor; mixed-anchor groups cannot be quantized; conversion is numerical only (D20). They are now explained instead of silently disabled.
- **Conversion keeps timing.** In the browser test, a seconds note at 0.5 s anchored to beats still starts at 0.5 s. An already beat-anchored note in the same selection keeps its stored `7/2` exactly.
- **Quantize** is the same `move-rhythm` command. With one note at beat 1/2 and pulses at 0 and 1, the tie goes earlier: `0/1`, the documented tie policy.
- **Reading a selection changes nothing** (saved file byte-equal), and undo restores each step exactly.

## 4. Decisions and deviations

- **New events stays a select**, not the radio pair the wireframe drew. Existing tests drive `#rhythm-new-anchor` with `selectOption` (D15); the explanation line carries the meaning the radio labels would have.
- **Reasons sit under each button**, not in one shared line. With three actions disabled for different reasons, one line could only explain one. `#rhythm-editing-reason` is kept for the no-selection case.
- **The bound-note reason points to Pitch identity** (detach there). B.07.5 adds no way to convert bound notes, by design.
- **"1 seconds, 1 beats"** uses the anchor names as nouns, as in the B.07.1 wireframe, rather than "1 seconds-anchored note".

## 5. Verification (actual results, this container)

| Layer | Result |
|---|---|
| Workstation unit tests | **Pass**, 134/134 (129 + 5 new) |
| `browser.mjs`, Chromium | **All suites pass**, including "Rhythm editing passed: explicit selection state, stored beats in the inspector, reasons and effects, New-notes chip, conversion, quantize, undo, phone", the tempo, references and rail suites, and the B.02.6e and B.02.7 acceptance runs. Run with the Firefox/WebKit loop disabled locally |
| Firefox / WebKit, audio probe, portable, release | Not installed here; **pass in CI** (§7) |
| Latency, standard fixture | Viewport p95 9.3 ms, gesture move p95 7.9 ms: in line with B.07.4 |

CI: see §7.

Requirements covered: R-029 (anchor and quantize enablement and reasons; B.07.6 audits the snapping half) and R-030. Plan gate items covered by existing suites that still pass: seconds and beat creation; timing preserved on conversion; tempo changes affect only beat notes (B.02.7); mixed selections follow the existing policy; pitch identities, modulation and history survive (identity, transform and integrated suites).

## 6. Open items

- Owner review of B.07.3, B.07.4 and B.07.5.
- Real-device and screen-reader checks of the per-action explanations.

## 7. CI

Commit `dba5946`: **Xen Workstation verification passed** on Chromium, Firefox and WebKit (the new suite printed its pass line three times), including the native audio probe, release build and portable checks: [run 47680769415](https://github.com/NickVuci/XenCore/actions/runs/47680769415). **Core verification passed**: [run 47680769387](https://github.com/NickVuci/XenCore/actions/runs/47680769387).

## 8. Next stage

**B.07.6, Rhythmic editing and transformations:** an audit of snap and quantize behaviour inside the rail (four pitch/time snap combinations, R-031). No new transformations.
