# B.02.4 — Musical event integration

## Research and scope

- R. B. Dannenberg (1994), “Abstract Time Warping of Compound Events and Signals,” ICMC proceedings. https://www.cs.cmu.edu/~rbd/papers/Abstract-Warping-ICMC-1994.pdf . Time transformations apply to continuous control functions (including pitch), not just discrete event onsets. A continuous pitch function in a beat coordinate must be composed with the inverse tempo map to obtain pitch in elapsed seconds.
- H. Honing (2001), “From Time to Time: The Representation of Timing and Tempo,” Computer Music Journal 25(3), 50–61. https://www.mcg.uva.nl/mmm-2003/papers/mmm-1/mmm-1.html . Distinguishes symbolic score-time, control/timing functions and event timing. This supports an explicit coordinate domain and separation of expressive timing from global tempo.
- Honing, “Is expressive timing relational invariant under tempo transformation?” Psychology of Music, https://doi.org/10.1177/0305735607070380 . Evidence that listeners can distinguish tempo-transformed performances cautions against treating mechanical time warping as a complete model of expressive performance.
- MusicXML 4.0 duration/divisions and sound elements, https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/divisions/ and https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/sound/ . Illustrate symbolic duration and playback tempo as distinct representations; Xen does not inherit quarter-note units or fixed tick resolution.

Targeted research of available article text and abstracts; not a systematic review. The data schema, interpolation error policy and limits below are engineering decisions, not evidence of musical perceptual thresholds. No claim of automatic expressive phrasing or tempo-dependent performance generation.

## Model

Keep xen-music-v1 untouched. Introduce a separate mixed-time project contract:

```js
{
 format:'xen-music-v2', tempoMap: validatedTempoMapOrNull,
 events:[
  {anchor:'seconds',event:{id:'free',start:.125,duration:.37,amplitude:.14,pitchCurve:[{offsetSeconds:0,pitch:9000}]}},
  {anchor:'beats',id:'glide',startBeat:'1/3',durationBeats:'4/1',amplitude:.14,
   pitchCurve:[{offsetBeats:'0/1',pitch:9000},{offsetBeats:'4/1',pitch:10200}]}
 ]
}
```

Seconds event is the unchanged legacy event wrapped with an explicit anchor. Beat event has exact canonical fraction strings, positive duration and signed start (pickup allowed). Curve offsets strictly increase from zero within duration, pitches are absolute cents above 1 Hz. Linear interpolation in each event's own time coordinate, last pitch held through release. One-point events remain held notes. IDs unique across both types, gains/pitches validated through legacy model. Overlap allowed. Tempo map required for beat events; null legal for all-seconds projects. Changing map does not modify either event's canonical data; only beat-event realization changes. No automatic snap, retune, tempo selection, or sound generation.

Immutable detached snapshots, max 16384 events, 16384 points per event and 250000 source/realized project points. Legacy model API still accepts only v1; new deserializer upgrades v1 to all-seconds v2 without choosing a tempo. No silent downgrade. Workstation-specific separate v2 envelope preserves existing pitch reference settings; bare v1/v2 music and v1 workstation envelopes are accepted by the new adapter. Current piano-roll UI still reads/writes only v1; explicitly export a realized v1 snapshot for it. The v2 file itself is not altered. No rhythm reference grid persisted in the document yet; B.02.5 handles its optional integration. No change to legacy UI save/load or project format.

## Complete curve transformation

Let T(b) be the B.02.3 forward map. A beat-anchored pitch trajectory p(b) realizes as P(t)=p(T^{-1}(t)). Simply mapping original knots and connecting them linearly in seconds is generally wrong. Insert tempo boundaries within each changing-pitch segment, then approximate nonlinear portions adaptively in their source coordinates. For piecewise-affine maps (step or equal endpoint ramps), rational arithmetic maps every original knot, tempo boundary, onset and end; pitch interpolation remains double precision in cents. Exact local offsets evaluated to seconds only at output. Held segments need no inserted knots. For nonlinear maps, evaluate the map numerically; preserve input rational data. For any differentiable monotonic source-to-target mapping whose derivative lies in [m,M], normalized chord displacement from its source fraction is bounded by (M-m)/(4m). Derivation: at source fraction u, deviation equals u(1-u) times the difference between mean slopes of the left and right intervals divided by the overall mean slope. Inside each supported monotone tempo segment, derivative ratio M/m is bounded by max BPM/min BPM for either direction. Multiply by absolute pitch change to obtain a conservative ideal-arithmetic error bound in cents. Refine by midpoint subdivision until below requested tolerance (default 0.1 cent, with small numerical margin). This is not a formal bound on floating-point roundoff. Reject collapsed source/target positions, invalid duration, excessive recursion or point budget. No silent clipping or pitch transposition.

Reverse conversion (seconds to beats) is explicit. For affine maps, convert the actual IEEE-754 source seconds to exact binary rational fractions, not decimal guesses or fixed tick quantization. Invert exact mapping and split at tempo knots. For nonaffine maps, require mode:'numerical' (even if a particular point happens to have rational inverse); resample the whole trajectory and store exact binary fractions of evaluated beat coordinates. This is approximate relative to the mathematical inverse. Subsequent realization may add another approximation tolerance. Signed beats can be represented, but realizing any event that begins before zero seconds fails because v1 and transport disallow negative starts. No automatic clipping. Musical pitch identity and gain unchanged; adaptive interpolation error is a numerical engineering threshold, not a psychoacoustic guarantee.

## API and boundaries

New public model: createSecondsEvent, createBeatEvent, validateAnchoredEvent, createAnchoredProject, validateAnchoredProject, upgradeLegacyProject, serializeAnchoredProject, deserializeAnchoredProject, withProjectTempo, replaceAnchoredEvent, beatPitchAt, numberToExactTime.

Realization/conversion: realizeAnchoredEvent, realizeAnchoredProject, anchorEventToBeats, anchorEventToSeconds, toAnchoredAudioEvents. Existing transport consumes the resulting validated v1 seconds project. The new adapter uses existing seek slicing, audible frequency checks and scheduling format. No live transport change or device playback claim. Generic immutable history supports tempo and anchor changes atomically. No automatic conversion or new editor controls. Editing and scheduling integration is B.02.5.

Workstation file adapter: serializeAnchoredWorkstation, deserializeAnchoredWorkstation, exportRealizedWorkstation. This is an interface for subsequent integration, not a claim the current UI directly edits mixed-time documents.

## Verification

Eight new musical test groups passed in an in-process execution with the actual checked-in mathematical, temporal, model and audio adapter modules: legacy migration and mixed anchoring, signed pickups and held tails, exact step warp and inverse, binary64 rational conversion, nonlinear forward sampled pitch error (1,601 positions in each of eight acceleration/deceleration cases at 0.05 cent requested tolerance), nonlinear roundtrip sampled error, polyphony and seek, immutable history and rejection/precision. Two document adapter test groups added to unified Node verification. Full CI is required. No human listening or physical hardware verification yet.

Prerequisite B.02.3 9086f519790653b0a39d33a55e129c6ba548f92f passed all gates: https://github.com/NickVuci/xen-tun-core/actions/runs/47402239278 . B.02.2 3d5f2052cbeaab38276389b5c61b5121802464b5 failed touch export: https://github.com/NickVuci/xen-tun-core/actions/runs/47402212039 . Diagnostic showed trusted touch start/release on Save without click. Follow-up trusted touch release activation and compatibility-click deduplication applied to both branches and inherited by this one, with unchanged actual download/content test. Verification pending at implementation; no waiver. The report-only unconfigured Firefox probe remains known and required configured probe must pass.

## Prerequisite closure and PCM gate
Both trusted-release corrective commits passed full core/workstation verification, including real touch export: B.02.2 b950154d7bb26b0a360ae2129286d4ac30f8f7da [workflow](https://github.com/NickVuci/xen-tun-core/actions/runs/47403423039), B.02.3 26070d158e14381584fcfe973d43372bd3c6ff4a [workflow](https://github.com/NickVuci/xen-tun-core/actions/runs/47403447751). Required configured audio checks passed; the preconfiguration Firefox probe remains report-only. No prerequisite failure remains. Added native Chromium OfflineAudioContext integration: serialize/deserialize mixed project, render a beat-anchored nonlinear BPM octave glide through the actual audio adapter at 48 kHz, seek into it, compare zero-crossing cycle frequencies to an independent analytic inverse plus Simpson average, enforce <0.5-cent error and silent tail. New PCM gate requires CI execution; the sampled analytic contour tests alone are not audio verification.
