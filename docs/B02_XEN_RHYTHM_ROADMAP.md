# B.02 — Xen Rhythm development roadmap

B.02 precedes further tonal workstation features. A reusable temporal engine, not a piano-roll-only grid. Separate additive temporal structure from pitch's multiplicative intervals while reusing Xen Math exact rational arithmetic.

## Baseline

Branch from f3bf85b49dd8d59a74a3f4aaca554cb9fb5c0224 (verified v0.1.1 workstation; [verification](https://github.com/NickVuci/xen-tun-core/actions/runs/47245760045)). User reports 110 ms extra compensation works acceptably on their current device. This is user-observed calibration, not universal latency. Persistence of device settings is a separate maintenance item. Do not hardcode the value. B.01 UX backlog remains deferred except core defects.

| ID | Objective | Acceptance |
|---|---|---|
| B.02.1 | Exact temporal arithmetic and cycle substrate | Strict rational quantities, additive arithmetic, constant tempo conversion, ordered cycles, phase, rotation, weighted subdivisions, deterministic JSON and rejection tests |
| B.02.2 | Rhythmic structures and reference grids | Separate pulse, subdivision hierarchy, accent/grouping, metre and cycle semantics; bounded guide enumeration and nearest-position queries; arbitrary cycles and unequal subdivisions |
| B.02.3 | Tempo and temporal reference mapping | Monotonic invertible tempo maps with explicit interpolation; origins and phase; tempo transition, precision and long-timeline tests |
| B.02.4 | Musical event integration | Audit absolute-seconds vs beat-anchored events; preserve old projects; explicit beat/time-lock behavior for all curve points; conversion, history, migration and undo |
| B.02.5 | Rhythm editing and scheduling | Optional guides, snapping, quantization and metronome through Xen Transport/Audio; preserve group timing and pitch; seek, tempo changes, guide toggles and synchronization tests |
| B.02.6 | Extended rhythmic systems | Concurrent cycles, polyrhythm, polymetre, phase alignment and nonuniform patterns; bounded enumeration; distinguish structures from sounded events |
| B.02.7 | Integrated rhythm milestone | Representative free-time, conventional, additive, swing and concurrent-cycle composition workflows; backend/browser regressions, portable artifact and physical playback review |

First milestone excludes metrical accent assumptions, rhythm generators, tempo ramps, symbolic irrational durations, notation, MIDI ticks and event schema changes. These can be introduced explicitly when requirements justify them. No universal beat unit, mandatory fixed tick resolution or automatic quantization.

Dependency: Xen Rhythm -> Xen Math (arithmetic only). Xen Music and integration adapters may consume Rhythm later; Xen Transport schedules seconds; Xen Audio owns output and clock. Separate interpretation, user preferences, display and scheduling from mathematics. All exact and approximate paths explicit.

- B.02.2: implemented exact layered reference grid engine; [research and acceptance gate](B02_2_RHYTHMIC_REFERENCE.md). Subsequently verified; see B.02.4 prerequisite closure. No workstation UI integration.

- B.02.3: implemented [tempo maps and temporal transformations](B02_3_TEMPO_MAPPING.md), exact and numerical APIs; Subsequently verified; see B.02.4 prerequisite closure. B.02.2 audit retry tracked in the design record. No workstation integration.

- B.02.4: implemented [mixed temporal anchoring, complete curve realization and versioned document migration](B02_4_MUSICAL_EVENT_INTEGRATION.md); subsequently verified at 4ea3004. B.02.5 consumes these interfaces.

- B.02.4: automated acceptance complete at 4ea3004; native tempo-warped PCM gate passed (0.01584 cent maximum).
- B.02.5: [rhythmic editing and scheduling](B02_5_RHYTHMIC_EDITING.md) implemented on separate branch; accepted at e6e2063.

- B.02.5: user manual acceptance 13/13 passed on 2026-12-04; forward-snap initialization defect corrected; full automated acceptance passed at e6e206319d0d041563837a8138e6051f0e2d6a1e.

- B.02.5b: [baseline consolidation and multi-grid architectural audit](B02_5B_BASELINE_AND_MULTI_GRID_AUDIT.md). Documentation-only closure on the accepted branch. B.02.6 must start from this closure or its verified descendant; no new runtime feature, no merge to master, no release-version bump.

- B.02.6a: [concurrent reference collections](B02_6A_CONCURRENT_REFERENCES.md) implemented as an additive exact beat-domain API; accepted at 78885af. No UI or legacy format changes.

- B.02.6b: [exact phase and alignment mathematics](B02_6B_PHASE_ALIGNMENT.md) accepted at dd510af. No UI or legacy format changes.

- B.02.6c: [generalized rhythmic pattern construction](B02_6C_PATTERN_CONSTRUCTION.md) accepted at 5ebbd58 with additive reusable constructors and transformations. No UI or legacy format changes.

- B.02.6d: [selective editing and concurrent scheduling](B02_6D_SELECTIVE_EDITING_SCHEDULING.md) backend accepted at 09575c0. Full document/UI integration deferred to B.02.6e.

- B.02.6e: [document and workstation integration](https://github.com/NickVuci/XenCore/blob/v0.1.1/docs/B02_6E_WORKSTATION_INTEGRATION.md) accepted at 5a198c2: all mandatory CI and 18/18 objective browser-driven checklist cases passed (user-requested substitute for manual interaction). Physical listening not performed.

- B.02.7: [integrated rhythm milestone](B02_7_INTEGRATED_RHYTHM.md) variable tempo editor and finite click-only transport accepted at 636e41f; all mandatory CI passed. User explicitly authorized tempo ramps and standalone playback beyond the initial exclusion.

## B.02 closure — 2026-12-04
All seven B.02 stages accepted for objective functional scope. B.02.1 exact temporal substrate verified through downstream Core and unified suites; B.02.2–B.02.6 acceptance references above; B.02.7 verified at `636e41fe21650afda7cbd7a07f3e112a6e5a1a7a`. [Final workstation log](https://github.com/NickVuci/XenCore/actions/runs/47430118342/job/145380867173), [native PCM log](https://github.com/NickVuci/XenCore/actions/runs/47430117948/job/145380865634). Physical playback review remains an explicitly unperformed hardware/listening item, not represented as passed. No master merge or version bump. Next direction: tonal workstation functionality, with [proposed B.03 audit and scope](B03_TONAL_PHASE_PROPOSAL.md) awaiting user approval.
