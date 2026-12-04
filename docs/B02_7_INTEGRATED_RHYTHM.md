# B.02.7 — Integrated rhythm milestone

Baseline: 877e534e2c5b441b38c61f73dd421ed07d53ace2; B.02.6e accepted 18/18 browser-driven checklist cases, full native PCM and portable CI passed; subsequent docs-only Core passed. [Acceptance evidence](https://github.com/NickVuci/xen-tun-core/actions/runs/47428736783). This phase extends the original milestone explicitly per user request; no new schema, notation system or generator.

## Variable tempo editing
Minimal text form: exact first-point elapsed seconds, one row per beat/BPM/interpolation. Existing Xen Rhythm validates positive BPM, increasing coordinates, step/linear-bpm/linear-period, final step, and numerical usability. Entire map is a document history transaction; tempo is not inferred from events. Seconds anchors fixed, beat anchors and entire curves re-realized. Undo/redo/save/recovery use existing document paths; failed validation leaves the document unchanged. Constant tempo shortcut remains available; no graphical automation lane.

## Standalone metronome
Explicit session-local Click only mode, requires metronome enabled and grid, positive finite absolute end time <=3600 seconds (default 60), start from transport position, end exclusive, no looping or implicit extension. Uses the existing transport/audio anchor, lookahead, cancellation generation and aggregate limits; ignores musical events in click-only mode, never creates dummy notes or persists clicks. No eligible clicks in remaining interval is a visible error. Pause/seek/stop retain existing semantics, replay after finish resets to zero. Natural audio release envelope remains unchanged. Normal playback still ends at the last musical release and ignores standalone end field. Changing click-only mode/end stops and resets; disabling metronome clears mode. No physical listening claim.

## Verification plan
Existing 18-case browser acceptance and all previous math/PCM/portable tests remain required. Add parser and transport tests, variable-tempo editing/undo/reload and mixed-anchor checks through browser, click-only with empty/nonempty projects and actual oscillator starts/finish/seek, representative conventional/additive/swing/polyrhythm/polymetre/phase-shifted/accelerating and mixed freeform workflows. Verify native click-only PCM and silence after natural envelope. Explicitly record scope limits and final CI. No master merge/version bump.
