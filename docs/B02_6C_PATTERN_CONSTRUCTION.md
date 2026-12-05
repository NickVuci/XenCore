# B.02.6c — Generalized rhythmic pattern construction

## Scope and constructor audit
Base: dd510af86a1453aad1e98c7a6e66baf8c4187350. B.02.6b core and unified unit/build passed at start; remaining browser/audio CI checked separately. No changes to UI, event model, tempo, scheduling or project files. Existing exact cycle rotation, weighted partition, equalReferenceLevel, subdivideReferenceLevel, reference hierarchy, independent collections and alignment already cover most required geometry. Do not duplicate these algorithms or introduce a new pattern schema.

| Need | Existing substrate | Added convenience |
|---|---|---|
| Unequal pulses and additive grouping | createRhythmCycle, createReferenceGrid | createGroupedReferenceGrid: group contiguous existing pulse durations by explicit positive counts; derive exact total and group durations |
| Swing, nested tuplets, local unequal partitions | subdivideDuration, subdivideReferenceLevel | appendReferenceSubdivision: atomically append one valid refinement with uniform or per-parent count/weight modes |
| Equal-span polyrhythm | equalReferenceLevel, createReferenceCollection | createPulseReferenceCollection: named pulse streams sharing exact span, optional signed phase displacement and explicit accents |
| Independent polymetre | createReferenceCollection | No duplicate constructor; use independent grid periods |
| Phase displacement, augmentation/diminution | exact additive arithmetic | transformReferenceGrid/Collection: common positive affine map |
| Rotation | rotateRhythmCycle | rotateReferenceGrid: re-root every explicit layer at a shared boundary, keep origin fixed, rotate accents with durations |

All outputs are existing immutable v1 grids or collections. Grouping does not assume equal pulse lengths. No default accent inference or notes/rests. A count partitions one parent step, not a conventional notated tuplet ratio. Mixed per-parent counts permit nested irregular subdivisions. New atomic refinement preflights aggregate steps before allocation; existing 256-step and 32-level caps apply. Streams use 1–32 distinct grid IDs, equal-span periods and separate origins; different cycle lengths already supported by collections.

Affine map is x' = pivot + factor*(x-pivot) + shift, factor positive rational. Periods/steps scale; origin transforms, IDs/hierarchy/accent weights remain unchanged; same transform over a collection preserves exact inter-grid relationships. No implicit tempo or event transformation. A rotation uses exact phase in [0,period), requires a boundary in every explicit layer, keeps origin fixed, rotates duration and corresponding accent together. This is pattern rotation, distinct from translating a grid. Cuts through spans reject instead of implicitly splitting spans, changing hierarchy or creating accents. Cycle-only grids have no internal rotation boundary.

## Representative musical fixtures
- 2+2+3 eighth-note groups with seven half-beat pulses (7/2 beats); unequal pulse grouping separately demonstrated.
- 2:1 swing subdivision; nested triplet/duplet refinements and different subdivision weights per pulse.
- 3:5 equal-span polyrhythm vs 3-beat and 5-beat polymetre (15-beat cycle-start recurrence). Signed phase offset fixtures.
- Exact fractional augmentation/diminution and inverse; shared pivot across collection; shared-boundary rotation and accent identity.
These demonstrate representability, not perceptual plausibility, cultural fidelity, or audible playback. Prior research record B02_2_RHYTHMIC_REFERENCE.md documents grouping vs meter (Katz 2022), unequal subdivisions (Polak & London 2014) and rhythmic priors (Jacoby & McDermott 2017; Jacoby et al. 2024). No new empirical claims or literature review required for this construction layer.

## Verification
Eight new test groups: additive/unequal, swing/nesting, polyrhythm vs polymetre, affine inverse, rotation, rejection/limits, independent signed integer-tick range oracle, independent affine/rotation geometry oracle. Existing v1 serialization, collections and alignment remain regression targets. Full CI pending at initial implementation. Next B.02.6d projected selectors and editing/scheduling. No UI expansion.

## Direct verification and prerequisite closure
All eight pattern, ten alignment and seven collection test groups passed direct execution of the committed source at `5ebbd5830998b0697751f9b5e36c7ccdad8a48dc` using the checked-in BigRational implementation (module imports and Node test assertions adapted for the isolated JavaScript runner). Full GitHub verification is independent of this check. B.02.6b full workstation CI subsequently passed; see its acceptance record. No new runtime changes in this documentation follow-up.

## Final acceptance
Executable commit 5ebbd58 passed [Core](https://github.com/NickVuci/xen-tun-core/actions/runs/47424243221) and [Workstation](https://github.com/NickVuci/xen-tun-core/actions/runs/47424243364); documentation head 687877d passed [Core](https://github.com/NickVuci/xen-tun-core/actions/runs/47424463789). No mandatory failures.
