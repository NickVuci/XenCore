# B.02.3 — Tempo and temporal reference mapping

## Research and architecture
A tempo map is a positive, monotonic mapping between rhythmic reference coordinates and continuous elapsed seconds. It is not a collection of sounded events or an expressive timing model.

- Dannenberg, R. B. (1997), “Abstract Time Warping of Compound Events and Signals,” Computer Music Journal 21(3). https://www.cs.cmu.edu/~rbd/papers/Time-Warping-CMJ-1997.pdf . Integrating reciprocal tempo over score position provides a beat-to-real-time transformation. This motivates the map, not the choice of three particular interpolation types.
- Honing, H. (2001), “From Time to Time: The Representation of Timing and Tempo,” Computer Music Journal 25(3), 50–61. https://doi.org/10.1162/014892601753189538 ; author text https://www.mcg.uva.nl/mmm-2003/papers/mmm-1/mmm-1.html . Retain score position and distinguish tempo change from individual timing deviations. A tempo map does not exhaust the representation of expressive timing.
- Desain & Honing, “The Tempo Curve Considered Harmful,” author text https://www.mcg.uva.nl/mmm-2003/papers/dh-91-c.html . Avoid treating an interpolation model as a psychological or musical law.
- “Computational Models of Expressive Music Performance: A Comprehensive and Critical Review” (2018), Frontiers in Digital Humanities. https://doi.org/10.3389/fdigh.2018.00025 . Distinguish global tempo, local tempo and event-level expressive timing.
- Dannenberg, Desain & Honing (1997), “Programming Language Design for Music,” in Musical Signal Processing. https://www.mcg.uva.nl/mcg-2023/papers/ddh-97-a/ddh-97-a.html . Supports explicit temporal transformation and separate specification/realization levels.

Targeted review of available abstracts, article text and indexed excerpts, not a systematic review. The interpolation choices, limits and error policy below are engineering decisions; no claim that they model human rubato by themselves.

## Schema
```js
{
 format:'xen-tempo-map-v1',
 startSeconds:'0/1',
 points:[
  {beat:'0/1',bpm:'60/1',interpolation:'linear-bpm'},
  {beat:'4/1',bpm:'120/1',interpolation:'step'}
 ]
}
```
Exact rational beat, BPM and first-point seconds anchor. Strictly increasing signed beat positions, positive BPM. Each point declares its outgoing interpolation, final point must be step. First BPM extrapolates before the first point, last BPM after the last. No forced beat unit or zero origin. Continuous seconds at joins; BPM right-continuous, step discontinuities allowed. Immutable canonical JSON, no event data. At most 4096 points. All points are in beat coordinates, not seconds.

For a segment of width W, local displacement x in [0,W], BPM endpoints B0/B1 and periods P0=60/B0, P1=60/B1:
- step: elapsed seconds P0*x.
- linear-period: P0*x + (P1-P0)*x^2/(2W). Exact rational forward; rational inverse only when the quadratic discriminant has a rational square root.
- linear-bpm: when B0 != B1, elapsed seconds (60W/(B1-B0))*ln(1+(B1-B0)*x/(W*B0)). Numerical forward and inverse; constant endpoints reduce to step.
All three are strictly increasing mathematically because instantaneous seconds per beat are positive. They are not interchangeable. For a four-beat 60->120 BPM segment the durations are respectively 4, 3 and 4 ln(2) ≈ 2.772589 seconds.

Exact absolute seconds remain available only through the first nonconstant linear-BPM segment's start, inclusive. Later absolute times depend on a non-rational integral and are rejected rather than silently rationalized. Exact local interval duration can still be computed after a non-rational ramp if the requested interval itself crosses no nonconstant linear-BPM portion. Exact BPM at rational beats is available for all three policies. Signed local durations supported. Exact inverse of a linear-period ramp rejects a non-square rational discriminant.

## Numerical evaluation
Explicit finite-number forward/inverse paths, lazy cached segment anchors and binary search; use log1p/expm1 and a stable normalized quadratic inverse. Numerical evaluation envelope is 0.001–1,000,000 BPM (not a musical or exact-domain restriction). Reject nonfinite, collapsed, reversed, or inaccurate segment widths (relative width tolerance 1e-8); reject interior results rounding to the endpoints and nonzero extrapolation displacements collapsing to zero. Near-equal endpoints that round to the same BPM use a constant numerical segment, not an exact claim. No promise of injectivity across every pair of adjacent floating-point numbers. Resolution depends on coordinate magnitude; exact paths or a closer origin are appropriate when available. Numeric tests include independent Simpson integration, positive/negative signed origins, exact/approximate inverse, near-flat ramps and both extremes of the supported BPM envelope. No universal real-time error bound is claimed.

## API
createTempoMap, createConstantTempoMap, validateTempoMap, serializeTempoMap, deserializeTempoMap; beatToSecondsExact, secondsToBeatExact, beatSpanSecondsExact, tempoAtBeatExact; beatToSeconds, secondsToBeat, tempoAtBeat. The exact APIs accept integer/bigint/fraction strings, approximate APIs accept finite Numbers. Distinct from B.02.1 single-rate beatsToSeconds helpers. Reference grids remain in beat space: map each returned guide's beat explicitly. Nothing in Xen Music, Transport, Audio or the workstation UI changes.

## Verification and prerequisite
B.02.2 latest audit commit 64103d9a184e6ce3ca62571c131f8a70cc6e0975 passed 19 rhythm tests and required unit/core verification, but first full browser run timed out waiting for a touch save download event. No workstation source changed in that audit. Retried the exact failed workflow, without relaxing assertions. https://github.com/NickVuci/xen-tun-core/actions/runs/47399648617 . At B.02.3 integration, retry state: completed, conclusion: failure. Treat failure as suspected intermittent until verified; B.02.2 formal closure requires successful retry or targeted correction.

Eight new tempo test groups passed in direct in-process execution with the actual checked-in Xen Math and Rhythm modules. Full Node/CI verification is required on the committed branch. B.02.4 will address how seconds-anchored and beat-anchored events and their pitch curves map through variable tempo, without silent project migration or retuning. 

## Touch export correction
Both attempts of the audit workflow 47399648617 passed rhythm and unit tests but timed out on the same touch save download. The correction attaches the Blob download anchor during user activation, defers URL revocation to 60 seconds, explicitly enables touch manipulation on Save, and requires stable on-screen geometry and a trusted touch click plus the original actual download/file content assertions in the browser test. Trace diagnostics are emitted if it fails. This targets plausible activation/Blob lifecycle problems; exact cause has not yet been established, and a passing rerun is required. No new UI feature or event schema change. The same correction is applied to B.02.2 and B.02.3 branches.

## Touch activation follow-up
B.02.3 corrective run 47402239278 passed all gates (27 rhythm tests), but B.02.2 run 47402212039 traced trusted pointerdown/up and touchstart/end on Save without a click. Implement direct trusted primary touch release on Save, rejecting cancelled, moved or out-of-target gestures; suppress subsequent compatibility click, retain keyboard/mouse click activation. The regression still requires a real download and correct file contents and checks one download per tap. This changes activation only, not serialization or the interface. Acceptance pending for this revision.
