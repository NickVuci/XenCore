# B.03.5b — Anchored Contour Realization and Transformations
Status: FINAL ACCEPTANCE — all mandatory CI gates passed on ed4c60e. Based on the B.03.5a audit correction c55bfe5. No persistence, per-knot identity or UI changes.

## Model and decisions
Absolute events retain their existing native temporal model and remain the default. A bound event has exactly one validated symbolic interval or qualified degree identity, a chosen zero-offset native knot, frozen numerical cents offsets, and a separate continuous displacement. Realized pitch = resolved anchor + displacement + interpolated offset. Preserve-mode binding leaves the sound unchanged; align mode explicitly translates the contour so the selected knot is at the anchor. Detachment returns the native absolute event without a tempo inverse. No snapping or hidden scale reassignment.

Exact interval transposition composes normalized interval values for interval anchors. Degree transposition requires explicit conversion to an interval identity (no arbitrary choice of a qualified target); absolute events remain numerical and absolute. Freeform translation changes displacement, not exact identity. Retuning is explicit, validates the complete candidate, and rejects a changed stable root association; general reference replacement/removal/history are deferred to 5c. Tempo changes preserve native beat and second positions and all pitch offsets. The in-memory project aggregate has no persistence format; old serializers reject bound events.

## Verification
Native cents interpolation and held tails lie within knot extrema; every knot is checked against Xen Audio bounds and all realized events are passed through the audio adapter, including clock precision. Numerical additions and transformations reject collapse, contour reversal and errors exceeding 1e-8 cents in local round trips; this is a binary64 check, not a proof of globally certified precision. Warp refinement retains the existing B.02 tolerance. Bound contours use the 4096-point identity limit; the old absolute model is unchanged.

Node tests cover absolute default, middle-knot binding, explicit alignment, native-time detachment, exact ratio composition/inversion, explicit degree conversion, mixed group transformation, independent 19edo and variable-tempo formulas, dense 2001-sample trajectory oracle, seek, retune, tempo change, malformed/unresolved anchors and atomic rejection. Existing Chromium OfflineAudioContext test gains a native PCM case: retuned and exact-transposed beat glide under 60→120 BPM ramp plus separate absolute seconds note, analytical cycle-average frequency checks and silent tail. All listed tests executed successfully; results below.

## Executed verification — 2026-12-04
Code commit: ed4c60e2d705a541a002bf1186b05cf3709f1370.
- [Core 47448501585](https://github.com/NickVuci/XenCore/actions/runs/47448501585): success, 54 files / 351 tests twice; 8 identity tests.
- [Music 47448501724](https://github.com/NickVuci/XenCore/actions/runs/47448501724): success; 43 tests twice, including all 5 new contour groups, and 15 Audio tests. 2,001 independent analytic trajectory samples passed at 0.025001-cent tolerance. Native Chromium 48 kHz PCM measured maximum anchored glide error 0.016054874139551846 cents, independent absolute note error 0.001672367577523338 cents (both < 0.5 cents). Mixed temporal voice count and silent tail passed.
- [Workstation 47448501591](https://github.com/NickVuci/XenCore/actions/runs/47448501591): success.

FINAL ACCEPTANCE — Core, Music and Workstation passed on ed4c60e; B.03.5a previously accepted. No known outstanding CI failures. Scope remains in-memory, without persistence or UI.
