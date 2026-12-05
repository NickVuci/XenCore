# B.03.5e — Integrated Musical Pitch Identity Architecture Audit
Status: audit candidate. B.03.5d final acceptance recorded 283f8cc, including actual three-browser mixed v5 recovery and two-run capacity measurements. No new musical functionality, per-knot anchors, schema or UI changes.

## Requirements traceability
| Requirement | Evidence and boundaries |
| --- | --- |
| Absolute default, independent stable roots, exact interval identity | 5a source/browser tests; exact comparison independent of floating point, same-root equality only; cross-root and absolute comparisons indeterminate. |
| Qualified degrees, signed periods, finite inventories, nominal aliases | 5a/5c, 5d1 source recipe tests and 5d4 seeded native round trips; exact collapse then explicit separation; no nearest inference. |
| Event-level contour, displacement, chosen zero knot, exact native times | 5b/5d2 direct reconstruction, no rebind or inverse tempo warp; 5d4 PCM and seeded curves. |
| Translation, exact transposition and inverse, tempo independence | 5b tests and integrated 5e sequence; degree conversion explicitly requested, absolute pitches stay absolute. |
| Reference removal/replacement, explicit continuity, preserve/follow/detach, atomic history | 5c and 5d2; integrated 5e sequence includes persisted plan namespace, undo/redo, cross-root equality distinction and beat-preserving detach. |
| Exact and numerical precision | 5a exact comparison; 5c exact dyadic root compensation; 5e guards nonadjacent collapse and cents-to-Hz aliasing; tolerance guards remain heuristic, not certified global bounds. |
| Full mathematical provenance, canonical v5, deterministic bytes | 5d1 recipe checks all source families, 5d2/4 native round trips; no derived cache persisted. |
| Legacy migration and export | 5d2 six input formats, absolute default, strict loss policy and 5d4 aggregate preflight, 5e integrated detach/flatten equivalence. |
| Atomic load/save, dirty state, revision/generation, recovery | 5d3/4 independent 4000-operation history oracle, stale-load/save, CAS, quota injection, corrupt backup, three-engine real IDB; 5e validates edit labels before mutation. |
| Bounded work and capacity | 5d1/2/4 parser limits, symbolic/rational scoped budgets and six capacity tests; 5e charges key generation and numerical term scans. Near-limit mixed decode varied 1.497–2.293s on prior runners; provisional representative target only. |
| Xen Rhythm/Audio/Workstation | Integrated linear-period inverse oracle, existing linear-BPM and exact temporal tests, native PCM, browser and portable release verification. No UI integration yet; legacy visible app remains separate, v5 headless lifecycle is the integration boundary. |

## Corrective findings
- Adjacent sign checks missed nonadjacent distinct offsets rounded to the same realized cents. Check all knot pairs via numerical-key map (linear work), retaining repeated equal offsets.
- Same-root distinct exact anchors could resolve to different numerical cents but identical Hz; dependency validation now checks both numerical coordinates. Different roots remain independent and exact aliases permitted. No change to general absolute pitch model.
- Non-string history label could throw during undo after mutating state. Validate label before document commit.
- Symbolic document work charged composition/expansion but not key generation and numerical term scans. Count these term visits under the existing aggregate termWork budget, no cap change.

## New integrated evidence
End-to-end composition sequence: reopen exact collapsed degrees and distinct equal-Hz roots, explicit split, continuous translation of bound/free events, exact interval transpose, replace tempo with linear-period ramp, revision-checked history/save and reopening, independent 2001-position analytic trajectory t=b-b²/8, detach through dependency transaction, beat-preserving v4 flattened copy, rejection of corrupt candidate and fresh load history. New numerical collision regressions, source/browser work budget tests and history label atomicity. Existing six capacity benchmarks, seeded mathematical oracles, real three-engine v5 recovery, native PCM and complete legacy/rhythm/audio regressions are mandatory.

No promise of worst-case latency or certified global numerical error; quota exhaustion injected rather than physically forced; headless state and dependency sessions remain separate APIs, eventual host must use explicit reference transactions and lifecycle semantics rather than bypassing policy via arbitrary replacement. Final acceptance requires all relevant CI gates and actual logs on the integrated audit revision.

## Executed integrated verification
Audit test revision 7d766fc: [Core 47455018163](https://github.com/NickVuci/XenCore/actions/runs/47455018163) success, 359 tests before and after rebuilding browser bundle. [Music 47455017970](https://github.com/NickVuci/XenCore/actions/runs/47455017970) success, 71 tests twice, 15 Audio tests. Actual Music logs confirm integrated sequence and 2001 linear-period oracle positions, nonadjacent offset rejection and distinct-cents/same-Hz rejection. Native Chromium PCM passed, persisted displaced contour max error 0.04454631885538259 cents, onset 1 sample; degree and interval 0.016054874139551846 cents, detached 0.001314169701347879, independent absolute 0.001672367577523338; concurrent music/metronome onset difference zero. [Workstation 47455018069](https://github.com/NickVuci/XenCore/actions/runs/47455018069) failed solely on new history label fixture: correct error `Invalid document edit or history label.` mismatched case-sensitive regex. Fixed assertion to check stable TYPE code, added positive nonadjacent repeated-offset case. No further production change.

Corrected verification commit aa8b9dea0885fef13baf31268657cb8571651847.
- Xen Music verification [47455208798](https://github.com/NickVuci/XenCore/actions/runs/47455208798): in_progress
- Core verification [47455208805](https://github.com/NickVuci/XenCore/actions/runs/47455208805): in_progress
- Xen Workstation verification [47455208762](https://github.com/NickVuci/XenCore/actions/runs/47455208762): in_progress
Final integrated acceptance withheld until all corrected gates and actual capacity/browser logs pass. B.03.6 remains gated on acceptance and user approval of architectural/UX proposal.

Corrected verification update: Core and Music workflows completed successfully on aa8b9de. Actual Music log job 145466801163 confirms 71/71 tests twice, 15/15 Audio tests, all three new integrated/precision fixtures (including legitimate repeated offsets), persisted native PCM max 0.04454631885538259 cents and onset 1 sample. Latest workstation unified unit/build: success. Full gate: in_progress.
