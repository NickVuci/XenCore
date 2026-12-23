# B.03 — Xen tonal reference structures (detailed roadmap)

Approved to begin B.03.1 audit by user, 2026-12-04. Subsequent implementation stages proposed for sequential approval. Baseline B.02 closure e41f8b521b883bc8984ff673578170cfe315b689. See [audit](B03_1_PITCH_DOMAIN_AUDIT.md), [B.02 acceptance](B02_7_INTEGRATED_RHYTHM.md). All seven B.02 functional gates remain mandatory. No master merge/version bump or new runtime in B.03.1.

| Stage | Deliverable | Acceptance gate |
| --- | --- | --- |
| B.03.1 | Source/API/test audit, mathematical counterexamples, dependency and compatibility contracts | Audit committed, baseline CI; no runtime changes |
| B.03.2a | Exact symbolic interval value algebra, explicit evaluation and bounded comparison | Legacy structural keys unchanged; equivalent ED fractions/products, rational vs symbolic vs approximation, huge inputs bounded; independent exact/numeric oracle |
| B.03.2b | Generalized periodic and finite tuning reference model; ED and JI constructors; exact periods and ordered qualified identities | 12edo, 22edo, 13edt, JI, finite inventory, near collisions and signed periods; deterministic serialization of reference data, no workstation schema yet |
| B.03.2c | OD/UD construction and mapping substrate audit | Explicit arithmetic/reciprocal spacing definitions, endpoints, exact rational cases and no implicit period; independent tests; only supported cases |
| B.03.2d | Regular temperament mapping and comma/kernel foundations | Explicit basis/rank/map orientation and generator tuning, integer linear map, comma maps to zero, reject malformed inputs; small meantone and ED fixtures; advanced optimization deferred |
| B.03.3a | Generalized scale construction and ordered modes/generator chains | Exact ED modular arithmetic, JI and finite cases, no-unison wrap, preserve generator/degree provenance, distinguish cardinality from iterations |
| B.03.3b | Scale interval spectra, MOS/well-formedness, adjacent variety, CS/propriety, equivalence | Independent full generic-spectrum oracle; LLss false MOS and JI triad CS; correct cyclic product; separate degenerate and approximate criteria; documented compatibility for legacy names |
| B.03.3c | MOS pattern construction and tuning realization | 5–9 note representative MOS patterns, arbitrary L:s ratios and period, rotations, collapsed/equal step cases, exact integer-step fixtures and closure; no backwards MOS notation |
| B.03.4 | Bounded multi-reference pitch projection, display/snap selectors, explicit retuning and contour-preserving edits | Exact qualified identities, coincident members, finite range and no target, tie policy, non-octave, complete curve and mixed time anchors preserved |
| B.03.5 | Pitch anchoring/identity decision and integration design | Demonstrate frequency-lock vs degree-lock vs interval-lock semantics; optional identity extension only with explicit approval; migration/undo/redo/recovery requirements; no automatic retune |
| B.03.6 | Minimal workstation integration and full acceptance | Actual browser editing and native PCM; 12edo/22edo/JI/MOS/non-octave/finite examples, rhythm regressions, backward file compatibility and portable engines; document objective vs hardware listening |

Ordering rationale: the existing exact-rational-only algorithms cannot serve ED or many temperament workflows; fix substrate before general reference construction and scale algorithms. Reuse proven source modules rather than duplicate them. B.03.2a is the immediate next task. Validate exact and approximate paths explicitly, use independently constructed fixtures (not engine self-checks), record known limitations and performance caps. For B.03.2d do not claim an entire regular temperament library from elementary map operations. For B.03.3b do not silently reinterpret existing names used by callers; design transition and tests. No broad UI polish, automatic quantization, harmony/counterpoint generation, MIDI/MPE, notation or interchange format work during foundational stages. Later tasks may be reprioritized by user after audit. Preserve freeform pitch, complete trajectories, existing temporal model and one shared audio clock.

## B.03.1 evidence
Source inspection and direct browser-bundle diagnostics completed. Exact executable predecessor passed all mandatory B.02 CI. Closure rerun and new documentation-only CI status to be checked independently; no runtime differences. No claim of corrected tonal algorithms until their implementation stages.

- B.03.1 Core verification passed (47431954045); B.02 closure workstation passed (47431182755).
- B.03.2a [exact symbolic interval algebra](B03_2A_SYMBOLIC_INTERVAL_ALGEBRA.md) accepted at 5a4eb3e: all mandatory Core, Music and Workstation CI passed. Next B.03.2b.

- B.03.2a final evidence: [Core](https://github.com/NickVuci/XenCore/actions/runs/47432962374), [Music](https://github.com/NickVuci/XenCore/actions/runs/47432962454), [Workstation](https://github.com/NickVuci/XenCore/actions/runs/47432962398). Exact value algebra is additive; legacy structural APIs unchanged.

- B.03.2a acceptance documentation Core passed (47433458471).
- B.03.2b [generalized tuning references](B03_2B_TUNING_REFERENCES.md) accepted at 88bac0a: all mandatory Core, Music and Workstation CI passed. No workstation changes. Next B.03.2c.

- B.03.2b final verification: [Core](https://github.com/NickVuci/XenCore/actions/runs/47434233848), [Music](https://github.com/NickVuci/XenCore/actions/runs/47434234107), [Workstation](https://github.com/NickVuci/XenCore/actions/runs/47434233805). Tuning-reference JSON is independent of existing workstation project formats; exact aliases retained and numerical collisions rejected in bounded evaluation batches.

- B.03.2b acceptance documentation Core passed (47434942313).
- B.03.2c [ED/OD/UD interval division model](B03_2C_INTERVAL_DIVISIONS.md) accepted at 4a5a41b: all mandatory Core, Music and Workstation CI passed. Arbitrary power-mean and irrational additive constructions deferred. Next B.03.2d.

- B.03.2c final verification: [Core](https://github.com/NickVuci/XenCore/actions/runs/47437479821), [Music](https://github.com/NickVuci/XenCore/actions/runs/47437479910), [Workstation](https://github.com/NickVuci/XenCore/actions/runs/47437479872). No workstation changes. Exact directed division model, finite/periodic inventories and supported coordinate maps accepted.

- B.03.2c acceptance documentation Core passed (47438119423).
- B.03.2d [regular temperament mapping and integer kernel foundations](B03_2D_TEMPERAMENT_MAPPING.md) accepted at 0853d91; all mandatory Core, Music and Workstation CI passed. Next B.03.3a.

- B.03.2d acceptance: Core 47438638101, Music 47438638149, Workstation 47438638127 all success.

- B.03.3a [generalized exact scales and ordered modes](B03_3A_EXACT_SCALES.md) accepted at 24feead; Core 47439800973, Music 47439800861, Workstation 47439800904 all passed. Legacy cyclic wrap corrected; legacy MOS/CS semantics still deferred to B.03.3b.

- B.03.3b [exact spectra and classification](B03_3B_SCALE_ANALYSIS.md) accepted at e189087; Core 47441567983, Music 47441567974 and Workstation 47441567948 all passed. Next B.03.3c.

- B.03.3c [MOS patterns and exact tuning realization](B03_3C_MOS_REALIZATION.md) accepted at 3b09df6; Core 47442653649, Music 47442499504 (identical runtime d3d93ab), Workstation 47442653699 all passed. Next B.03.4 pitch projection and edits.

- B.03.4 detailed [pitch reference and editing plan](B03_4_PITCH_REFERENCE_EDITING.md); B.03.4a concurrent symbolic reference collections accepted at 7066638; Core 47443933868, Music 47443933803 and Workstation 47443933942 all passed. B.03.4b bounded projection and snapping next. No UI or document schema changes.

- B.03.4b bounded pitch projection and snapping implemented; CI pending. See B03_4_PITCH_REFERENCE_EDITING.md. Next B.03.4c canonical pitch edits.

- B.03.4c accepted at 9260021 (all three CI gates); B.03.4d session adapter implemented, CI pending. B.03.5 pitch identity and persistence decision next.

- B.03.5 final integrated acceptance recorded at a3cd4a7 (executable aa8b9de): Core 47455208805, Music 47455208798, Workstation 47455208762 passed, actual capacity, native PCM and three-engine recovery/release logs reviewed. See [integrated audit](B03_5E_INTEGRATED_AUDIT.md).
- B.03.6 [detailed workstation architecture and UX proposal](https://github.com/NickVuci/XenCore/blob/v0.1.1/docs/B03_6_WORKSTATION_INTEGRATION_PROPOSAL.md) — approved A–I on 2026-12-04. Staged 6a–6g.

- B.03.6a finally accepted d1014ce; B.03.6b finally accepted 2922536 (corrected Firefox inspector precision and all three browser engines). B.03.6c [file and recovery integration](https://github.com/NickVuci/XenCore/blob/v0.1.1/docs/B03_6C_FILE_RECOVERY.md) finally accepted c41ca88 (corrected c6f5411; all three browser engines, recovered native PCM, portable storage-denied).

- B.03.6d [tonal reference controls](https://github.com/NickVuci/XenCore/blob/v0.1.1/docs/B03_6D_TONAL_REFERENCES.md) finally accepted (aa24cfb full CI, all three tonal and portable gates; see its final acceptance and the 6e record).

- B.03.6e [event identity and dependency interaction](https://github.com/NickVuci/XenCore/blob/v0.1.1/docs/B03_6E_EVENT_IDENTITY.md) finally accepted 5ebdc95 (a4d0960 full CI, three engines, portable and PCM).
- B.03.6f [exact transformations](https://github.com/NickVuci/XenCore/blob/v0.1.1/docs/B03_6F_TRANSFORMATIONS.md) finally accepted on executable 4b4fb1a (group-quantization residual correction; Core, Music, Workstation full CI, three engines, touch, portable and PCM).
- B.03.6g [full integrated workstation acceptance](https://github.com/NickVuci/XenCore/blob/v0.1.1/docs/B03_6G_INTEGRATED_ACCEPTANCE.md) recorded on executable ff0037e: decisions A–I and ten workflows traced, seeded 4000-operation oracle, three-engine host/workflow/latency/portable gates, native PCM; tempo/rhythm no-op history defect corrected. Release/master decision separate.
