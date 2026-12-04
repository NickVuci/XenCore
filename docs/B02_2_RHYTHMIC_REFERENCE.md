# B.02.2 — Rhythmic structures and reference grids

## Verified prerequisite
B.02.1 source e77754cbba91201b35ec4855fcd8ad6f77aed91e passed [core CI](https://github.com/NickVuci/xen-tun-core/actions/runs/47248428366) and [full workstation CI](https://github.com/NickVuci/xen-tun-core/actions/runs/47248428359). Seven rhythm tests passed. All required audio/browser checks passed after provision of the virtual audio device. Preserve the B.02.1 acceptance record.

## Research and design decisions
Targeted review of available publisher descriptions, abstracts and online research articles, not a comprehensive reading of the monographs.

- Lerdahl and Jackendoff (1983), A Generative Theory of Tonal Music, MIT Press: https://mitpress.mit.edu/9780262620944/a-generative-theory-of-tonal-music/ ; Clarke (2017), North Indian Classical Music and Lerdahl and Jackendoff's Generative Theory — a Mutual Regard, Music Theory Online 23(3): https://mtosmt.org/issues/mto.17.23.3/mto.17.23.3.clarke.html . Distinguish group spans from metrical hierarchy. Do not turn all GTTM preference rules into universal engine invariants.
- London (2012), Hearing in Time, 2nd ed., Oxford University Press: https://academic.oup.com/book/9899 ; non-isochronous meters: https://academic.oup.com/book/9899/chapter-abstract/157219897 . Meter and entrainment are perceptual concepts; unequal durations can participate in meter, but mathematical representability does not establish perceptual viability.
- Clayton (2020), Theory and Practice of Long-form Non-isochronous Meters: The Case of the North Indian rupak tal, Music Theory Online 26(1): https://mtosmt.org/issues/mto.20.26.1/mto.20.26.1.clayton.html . Avoid assuming that simple short asymmetric cycles fully characterize diverse musical cultures.
- Roeder (2001), Pulse Streams and Problems of Grouping and Metrical Dissonance in Bartok's "With Drums and Pipes", Music Theory Online 7(1): https://mtosmt.org/issues/mto.01.7.1/mto.01.7.1.roeder.html . Allow independent reference layers, not only one mandatory hierarchy.
- Jacoby and McDermott (2017), Integer Ratio Priors on Musical Rhythm Revealed Cross-Culturally by Iterated Reproduction, Current Biology 27(3), 359–370: https://pubmed.ncbi.nlm.nih.gov/28065607/ ; Jacoby et al. (2024), Commonality and variation in mental representations of music revealed by a cross-cultural comparison of rhythm priors in 15 countries, Nature Human Behaviour: https://pmc.ncbi.nlm.nih.gov/articles/PMC11132990/ . Support exact rational duration without imposing a universal accent preference or restricting every duration to a particular small integer ratio.
- Toussaint (2005), The Euclidean Algorithm Generates Traditional Musical Rhythms, Bridges: https://archive.bridgesmathart.org/2005/bridges2005-47.html . Onset generation and reference geometry are distinct tasks. Euclidean generation and MOS-like rhythmic structures are future work.

## Model
A positive rational common period and signed origin; implicit cycle layer; independent explicit meter/group/pulse/subdivision layers. Each layer exactly partitions the common period into positive spans. Optional parentId requires a refinement of every parent boundary; parents precede children to avoid cycles. Layer roles are declarations rather than perceptual inference. Accent weights at span starts are optional nonnegative exact values (null unspecified); zero is not equivalent to unspecified. They are not gain, duration, velocity, probability or actual sound. Coincident guides preserve all identities and weights. No default aggregation.

Reference groups are recurring temporal spans, not an event phrase segmentation algorithm. One shared period and origin per grid deliberately limits this milestone: independent phases/periods, changes of metre, expressive timing, nonrational symbolic durations, and perceptual validation remain future tasks. The engine does not generate notes, alter scheduling, or quantize events.

## Queries
referencePhases returns sorted unique phases with member identities. referenceGuidesInRange enumerates closed [start,end] using exact BigInt ordinals; checks count before allocation. 4096 default/65536 maximum; 32 layers and 256 steps per layer. Negative positions and large indices are exact. nearestReferenceGuide supports inclusive previous/next or nearest with explicit earlier/later ties and selected levels. referenceSpansAt returns half-open containing spans. No traversal of preceding cycles. Serialization is immutable, versioned JSON. No fixed tick resolution.

## Examples
- 4 equal pulses with 2 equal subdivisions each, grouped 2+2.
- 6 equal subdivisions grouped 3+3 versus 2+2+2.
- 7 units grouped 2+2+3, seven equal pulses with 2/3+1/3 subdivisions.
- Unequal pulse lengths 2+3+2.
- Independent grouping 3+3 and pulse layer 2+2+2 over a common six-unit cycle.
- Identical geometry with different optional accent weights.

## Acceptance gate
Preserve B.02.1 API and tests; test exact subdivision, optional hierarchy, independent layers, accents, coincident identity, signed origins, boundaries, nearest ties, bounded large ranges, strict schemas, immutability, deterministic serialization, and consistency of range and nearest queries. Unified CI must pass. Mathematical representation does not establish perceptual validity. No UI, event schema, audio or transport changes.


## Additional independent audit and literature

- Palmer & Krumhansl (1990), “Mental representations for musical meter,” Journal of Experimental Psychology: Human Perception and Performance 16(4), 728–741. https://doi.org/10.1037/0096-1523.16.4.728 . Their corpus, judgment and memory findings support differentiated metrical strengths. The engine retains caller-declared accent weights rather than claiming a universally valid weight table.
- Polak (2010), “Rhythmic Feel as Meter: Non-Isochronous Beat Subdivision in Jembe Music from Mali,” Music Theory Online 16(4), https://mtosmt.org/issues/mto.10.16.4/mto.10.16.4.polak.html ; Polak & London (2014), “Timing and Meter in Mande Drumming from Mali,” Music Theory Online 20(1), https://mtosmt.org/issues/mto.14.20.1/mto.14.20.1.polak-london.html . The latter full online article documents categorically uneven subdivisions within regular beats and considers possibilities with multiple non-isochronous levels. The exact rational engine allows uneven subdivisions as reference geometry, without claiming that any chosen rational ratios faithfully reproduce a performed tradition.
- Katz (2022), “Metre, grouping, and event hierarchies in music: A tutorial for linguists,” Language and Linguistics Compass, https://doi.org/10.1111/lnc3.12472 . The distinction between metrical structure and event constituency reinforces that a reference group is not an inferred phrase or event grouping.

Sources consulted through abstracts/publisher descriptions and the full Polak & London article. No universal perceptual model is claimed. The chosen shared-period layered partition is an engineering representation: a `pulse` role can describe unequal beat spans, an equalReferenceLevel is specifically isochronous, and an optional parent relation enforces exact refinement. Accent is an optional nonnegative rational weight, not a normalized gain; weights larger than one are valid. A level starts at the common origin, so independent phases and sparse non-partition accent layers are not yet represented. A finer level may use a single weight in a parent segment to leave it undivided. No note/rest semantics are implied.

Added independent audit tests: multi-level uneven beat/subdivision refinement at shifted origin; exact span boundary and accent/null semantics; an independent brute-force oracle deriving guides from input durations over negative and positive cycles, checking all layer filters, inclusive directional queries, and both tie policies; and accent independence from geometry. All 19 test groups (7 temporal, 9 reference, 3 audit) passed in an in-process execution against the actual shared BigRational implementation and current source modules. The full Node/CI acceptance is separate; do not infer it from this execution.

## Touch export correction
Both attempts of the audit workflow 47399648617 passed rhythm and unit tests but timed out on the same touch save download. The correction attaches the Blob download anchor during user activation, defers URL revocation to 60 seconds, explicitly enables touch manipulation on Save, and requires stable on-screen geometry and a trusted touch click plus the original actual download/file content assertions in the browser test. Trace diagnostics are emitted if it fails. This targets plausible activation/Blob lifecycle problems; exact cause has not yet been established, and a passing rerun is required. No new UI feature or event schema change. The same correction is applied to B.02.2 and B.02.3 branches.

## Touch activation follow-up
B.02.3 corrective run 47402239278 passed all gates (27 rhythm tests), but B.02.2 run 47402212039 traced trusted pointerdown/up and touchstart/end on Save without a click. Implement direct trusted primary touch release on Save, rejecting cancelled, moved or out-of-target gestures; suppress subsequent compatibility click, retain keyboard/mouse click activation. The regression still requires a real download and correct file contents and checks one download per tap. This changes activation only, not serialization or the interface. Acceptance pending for this revision.
