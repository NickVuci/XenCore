# Proposed B.03 — Xen tonal reference structures and tuning/scale integration

Status: proposed after B.02 closure, not approved or implemented. The B.02 roadmap explicitly precedes further tonal workstation features; no canonical numbered B.03 specification found. The older core-library roadmap concerns a distinct sequence of mathematical phases; do not equate its Phase 3 with workstation B.03. Its status text may be stale: source tree includes JI, generator, scale, equal-division and temperament modules, but existence is not evidence of full correctness or integration. Begin from accepted B.02 runtime 636e41fe21650afda7cbd7a07f3e112a6e5a1a7a or documentation-only descendant.

## Objective
Build the pitch-domain counterpart of the reference/event separation now established in rhythm. Preserve unrestricted continuous pitch and curves, explicit retuning, existing project compatibility, and rational/symbolic identity distinct from evaluated cents/Hz. Reuse existing Xen Math APIs where verified; do not rebuild a parallel tuning library or presume 12edo or octave periodicity. Focus on musical capabilities rather than another broad UI polish cycle.

## Proposed sequence (subject to approval)
1. **B.03.1 — Pitch-domain architecture and core audit.** Inventory actual public exports, representations and tests of JI, interval expressions, equal divisions, generators, MOS/pattern analysis and existing workstation pitch references. Audit exact/numerical boundaries, period semantics, identity and evaluation. Identify gaps with evidence and define reusable contracts before changing runtime.
2. **B.03.2 — Tuning reference models.** Distinguish reference frequency, interval/pitch-class identity, period, tuning mapping and evaluated pitches; support periodic and explicitly finite structures as justified. Establish exact symbolic versus approximate pathways and deterministic ordering; do not impose 12edo or octave.
3. **B.03.3 — Scale and mode structures.** Separate tuning inventory from selected scale degrees, rotation/modes, unequal step patterns, generator chains and period. Reuse verified constructors and analysis (including MOS) with representative fixtures. No tonal-function assumptions.
4. **B.03.4 — Pitch projection, selective guides and snapping.** Project reference pitches into continuous pitch space, bounded range/nearest queries and tie policies. Independently select display and snap targets; no automatic retuning. Distinguish pointwise retune from contour-preserving translation and explicit scale-degree operations.
5. **B.03.5 — Musical identity and transformation audit.** Decide whether optional symbolic anchors/identity metadata are justified; compare frequency-locked vs degree-locked workflows before any versioned schema extension. Preserve temporal anchors and curves, and support undo/redo/migration/recovery if approved. Do not conflate tuning selection with changing existing events.
6. **B.03.6 — Minimal workstation integration and verification.** Representative 12edo, 22edo, unequal MOS, JI and non-octave workflows as applicable; exact independent tests, actual browser gestures, native PCM pitch/curve accuracy, backward-compatible save/reload and portable release.

Harmony, counterpoint, composition generation, notation, MIDI/MPE and full scale workshop UX are subsequent scopes, not prerequisites for this audit. Keep existing rhythmic tests mandatory. First task is B.03.1 only after approval; do not commit implementation as part of B.02 closure.

## B.03.1 update
User approved the initial audit. See [completed source audit](B03_1_PITCH_DOMAIN_AUDIT.md) and [detailed successor roadmap](B03_XEN_TONAL_ROADMAP.md); this original proposal remains historical. Next runtime work requires separate stage execution.
