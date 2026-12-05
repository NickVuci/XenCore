# XenSound decision log

Status values: **Recorded** (a fact or a requirement fixed by the B.05 brief), **Proposed** (awaiting the project owner's approval), **Accepted** (approved by the project owner; cite where), **Superseded**.

No proposed decision may be implemented as if accepted.

| ID | Decision | Status | Rationale / evidence |
|---|---|---|---|
| D-001 | Branch point is `4fcbdf8` (tip of `claude/gifted-thompson-kif4ek`). It contains accepted executable `ff0037e` and its acceptance record `60d2591`. The four later B.04.1 commits change only CI, test-only generators and docs; product code is identical to `ff0037e` | Recorded | `git merge-base --is-ancestor ff0037e 4fcbdf8`; `git diff --stat 60d2591 4fcbdf8` (4 files: workflow, 2 test scripts, B04_1 audit). [README](README.md#branch-point) |
| D-002 | XenSound lives in `xen-audio` subpaths (`xen-audio/sound`, `xen-audio/engines/*`). Pure modules are free of Web Audio | Proposed | Brief §1 "extension of xen-audio"; reuse by non-audio tools ([proposal §9.3](B05_1CDE_ARCHITECTURE_PROPOSAL.md#93-package-placement)) |
| D-003 | Existing public API, constants (`MIN/MAX_FREQUENCY`), node graphs and tests are preserved unchanged. The legacy engine is the regression reference | Recorded | Brief §3.3; audit §1 shows the workstation pitch domain imports the bounds |
| D-004 | `scheduleFrequencyVoices` stays on its existing code path until sample-identical PCM equivalence with `legacy-oscillator@1` is demonstrated; any consolidation is a separate approved step | Proposed | Risk control; proposal §8 |
| D-005 | Hybrid DSP: native-node engines first; AudioWorklet runtime only for methods native nodes cannot express, gated by portable-release evidence | Proposed | Research §1, §6; proposal §9.1 |
| D-006 | Instrument instances embed fully resolved parameter snapshots plus preset provenance; library changes never alter projects | Proposed | Brief §3.3 ("sound as originally intended"); proposal §2 |
| D-007 | Persistence direction: sidecar `sound` section keyed by event ID in a future workstation envelope (P1); no schema before separate approval | Proposed | Keeps musical identity schema untouched; proposal §10 |
| D-008 | New presets are RMS-normalised to the sine reference (0.099 RMS at dynamic 0.14, 220 Hz); headroom stage defaults to unity | Proposed | Audit §3.5 (knee reached by 5 coherent voices); proposal §7 |
| D-009 | Nominal pitch = the event's `pitchCurve`, never modified by instruments. All `ratio` parameters are relative to it. Synthesis vibrato is a separate acoustic `pitchOffset` | Proposed | Brief §3.2, B.05.4, B.05.6 |
| D-010 | Tuning-derived spectra are explicit derivations, frozen at derivation, with an optional explicit live link | Proposed | Brief §3.2 ("unless an explicit tuning-dependent relationship has been established") |
| D-011 | Cancellation (Stop/cancel/interruption) always uses the existing 60 ms gate fade, independent of instrument release tails; musical release uses the instrument tail | Proposed | Preserves accepted transport semantics; proposal §4 |
| D-012 | No sample assets in the core bundle; optional packs by content hash with per-file licence records; Iowa MIS not distributed until terms are confirmed | Proposed | Brief B.05.5; research §7 |
| D-013 | Cost budget in OVE (oscillator-voice equivalents), default 512, atomic rejection, no silent quality reduction | Proposed | Audit §3.6; brief B.05.9 "prevent silent degradation" |
| D-014 | Every psychoacoustic output names its model and variant (e.g. "Sethares 1993 product weighting") and is labelled as a model prediction | Proposed | Research §3.1–3.2; brief §5 |
| D-015 | Baseline measurements use real Chromium `OfflineAudioContext` PCM; container CPU figures are relative, not user-hardware claims | Recorded | Audit §3 |
| D-016 | Work is committed to `claude/friendly-shannon-xni1sc` (session branch required by the execution environment) and mirrored to `feature/xen-sound` (requested by the brief); both point at the same commits | Recorded, confirmation requested | Proposal §14 item 10 |
