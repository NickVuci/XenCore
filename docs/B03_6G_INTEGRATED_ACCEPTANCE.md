# B.03.6g — Full integrated workstation acceptance
Status: FINAL INTEGRATED ACCEPTANCE of B.03.6 (stages 6a–6g) on executable ff0037e (`ff0037eee3df777a91a971b5e6da9694161d6bf5`, branch claude/gifted-thompson-kif4ek). B.03.6f finally accepted on 4b4fb1a (see [6f record](B03_6F_TRANSFORMATIONS.md)). Approved architecture: [B03_6_WORKSTATION_INTEGRATION_PROPOSAL.md](B03_6_WORKSTATION_INTEGRATION_PROPOSAL.md) §§9–10, decisions A–I. No new functionality, schema, per-knot anchoring, version bump or master merge. Release and master decisions remain separate.

## Corrective findings in 6g
1. **Identical tempo/rhythm replacement created history (defect, corrected).** The new integrated oracle found that a `tempo` or `rhythm` command whose validated value equals the current one committed a new undo entry, bumped the revision and notified host effects, while the canonical wire stayed byte-identical. This violated §3 ("No-op commits do not create history"). `prepareNativeEdit` now returns the unchanged document when the validated canonical serializations are equal, as `legacy-reference` already did, so the existing no-op path applies. A targeted coordinator test was added; the oracle fails at that step without the correction. The legacy rhythm and B.02.7 tempo browser acceptance flows still pass.
2. **Group quantization onto a bound anchor's own pitch (6f, corrected in 4b4fb1a).** See the 6f record.
3. Test-only corrections made while building the oracle (no application change): the default snapshot realization uses the accepted 0.1-cent warp, so the protocol's .025 + 1e-6 bound is checked on an explicit `.025` realization (both are checked); dirtiness is history-entry identity (an edit that reproduces saved bytes, e.g. bind then detach, stays dirty), as in the 6a/5d oracles; recovery tickets are read from a reopened store, as a new tab would.

Local observation: with Playwright 1.63 / Chromium build 1243 in this development container, the existing tonal-host coincidence-list assertion fails, but only when run after the earlier fixtures, and with or without the 6g changes. It passes in isolation, and on CI (Playwright 1.51.1) in all three engines on 4b4fb1a and ff0037e. It is recorded as an environment-dependent fixture-order sensitivity for follow-up; nothing was changed or relaxed.

## Approved decisions traced (A–I)
| Decision | Evidence on ff0037e |
| --- | --- |
| A One canonical document, one history | Coordinator/session (6a); integrated oracle: 4000 operations, byte-exact model of every document/revision/undo/redo/dirty/effect; reference transactions publish one session edit; rejected/stale/forged plans have no effect. |
| B Absolute default, explicit bind, snap separate | Tonal host "absolute draw"; integrated workflows bind only on explicit Preview/Apply; oracle quantize/cents keep identity; tonal snap with no target refuses (workflow 4). |
| C Collapsed tonal panel + contextual inspector | Tonal, identity and transform hosts in all engines; narrow portrait 390×844 and landscape 844×390 without horizontal overflow; 44 px transformation targets at narrow width. |
| D Independent show/target, explicit Legacy/Tonal/Off, session-only | Tonal host independent targets; oracle configure changes invalidate plans without dirtying; workflow 4 "0 targets" refusal. |
| E Native gesture semantics, no silent clamp/detach | Native canvas host (resize/move parity); oracle: native time unchanged by every pitch, tempo, rhythm and reference operation; 2001-position analytic tempo trajectory on every tempo change (1,392,696 samples); precision and out-of-range rejections. |
| F Stable IDs, shared-root previews, explicit continuity/removal | Identity host; oracle root retunes with explicit per-event preserve/follow (exact shift checks; equal-Hz root S untouched); workflow 7 stale removal preview, then explicit detach. |
| G Explicit upgrade/export, v5 preference, one IDB lifecycle | File/recovery host (legacy read-only restore, explicit upgrade, loss report, previous generation, conflict, reconnect); IndexedDB two-tab CAS; oracle recovery round-trips every 250 operations (16 checks, byte-exact, dirty flag); portable storage-denied v5. |
| H ED/JI/finite/scale/MOS/generator authoring, temperament preserved | Tonal host and portable tonal authoring in all engines; workflow 4 non-octave tritave reference with exact alias members. |
| I Seven stages, strict acceptance, soft performance targets | 6a–6f acceptance records; this record; performance below. |

## Required verification areas
| Area | Evidence |
| --- | --- |
| Freeform | Legacy browser suite: drawing, polyphony, curves, move/resize/delete, pan/zoom, save/load, invalid import, playback; B02.6e 1 freeform v4. |
| Exact provenance | Oracle recomputes every bound pitch from exact BigInt monzo keys and predicts the exact composed interval key for 3/2, 2/3 and 3^(k/13) transposes; workflow 5 returns to the exact key `2:-2/1;5:1/1` / `3:-1/1;5:1/1` after explicit inverse, displacement and knots unchanged. |
| Stable roots | Equal-Hz roots R/S (oracle), T (workflows): edits to R never change events on S/T. |
| Mixed temporal anchors | Oracle fixture: beat-bound, seconds-bound, seconds-absolute and beat-absolute events; group operations across all of them. |
| Dependencies | Oracle root retune with incomplete-choice refusal and random preserve/follow; identity host; workflow 7. |
| Transformations | Oracle cents/interval/ED/quantize with independent nearest-target (ties higher) and common-shift checks; transform host in three engines. |
| Rhythm and transport | Oracle rhythm/tempo replacement leaves events and context byte-identical; B02.6e/B02.7 acceptance flows; PCM click and music onset difference 0 s, click error 1.35 samples. |
| v5/legacy/recovery | Oracle load/save/malformed decode (null time, absorbed displacement, reversed offsets, empty roots, duplicate IDs) rejected atomically; file/recovery and IndexedDB hosts; portable. |
| Resource caps | Six capacity tiers including near-limit 250,000 / 32,768 / 208,000 native knots; aggregate point-limit rejection; persistence/recovery/history limit suites (Music 72). |

## Ten user workflows (all three engines unless stated)
1. Freeform draw/save of an old absolute project unchanged: legacy browser suite (Chromium) and portable startup/draw/save/load (all three); file/recovery host legacy restore (all three).
2. 22edo guide snapping remains absolute: tonal host (22edo, absolute draw).
3. Bind a note to a degree with Preserve, change the root, undo/redo: identity host.
4. Non-octave reference with no target, and alias choice: **new** integrated workflows (tritave reference, refusal, x/y aliases listed separately, explicit bind to y with sound preserved); tonal host MOS/finite.
5. Exact 3/2 transpose and inverse on a mixed bound/free selection: **new** integrated workflows.
6. Beat-anchored glide under nonlinear tempo, independent absolute note and rhythmic click: transform/native canvas hosts; B02.7 mixed anchors; native PCM (Chromium).
7. Remove a reference with explicit detach/reassign, stale preview: identity host (reassign) and **new** integrated workflows (stale after undo/redo ABA, then explicit detach, undo/redo).
8. v5 reopen, legacy export refusal and loss report: file/recovery host.
9. Dirty replacement cancellation, simultaneous tabs, corrupt previous-generation recovery: legacy suite "cancelled replacement"; IndexedDB two-tab CAS and prior generation; file/recovery host.
10. Portable offline startup, drawing, export/reopen, recovery unavailable status: portable release, all three engines.

Mouse input is exercised in every host fixture. Touch emulation (Chromium) covers tap transformation preview/cancel/apply/undo, selection, marquee, axes, navigator, pan/pinch. Keyboard: Space/Enter/Escape on transformation controls, focus and shortcut suites. Narrow portrait and landscape were checked.

## Seeded integrated state oracle
`apps/workstation/tests/integrated-oracle.test.mjs`, seed 0x6a17, 4000 operations, 18 operation kinds, each 173–450 times: gain, cents, interval, ED, quantize, tempo, rhythm, root retune, detach, bind, undo, redo, save (including failed saves), load (including refused dirty load), malformed load, stale/forged/cross-session/cancelled/ABA plans, malformed commands, precision rejection. At every step it checks byte-exact document, revision, dirty, canUndo/canRedo, host effect count (2752 actual = 2752 modelled), and agreement of coordinator native realization with the independent wire oracle (1e-8 cents). It runs in the unified unit gate in about 12 s.

## Performance (actual CI job 145515683554, GitHub-hosted ubuntu-24.04, Node v22.23.5)
Six isolated capacity benchmarks, decode ms (baseline 531/976/111/637/164/1710 → this run): absolute representative 631, near-limit 1239; symbolic 141, near-limit 830; mixed 215, near-limit 2174 (near-limit not guaranteed; high-water RSS 288,740 KiB). Representative tiers ≤2 s. Node planning: canvas 200 events/2000 knots p50/p95 2.508/7.502 ms; transform 2 events 0.842/2.961, 64 events 1.257/2.011; guide projection 2.149/3.461, snap 0.894/2.208.

Actual-browser interaction (`interaction-latency-browser.mjs`; 200 events, 2000 knots, 40 bound; handler time between window capture/bubble around real Playwright input; p50/p95 ms):
| Measure | Chromium | Firefox | WebKit |
| --- | --- | --- | --- |
| Viewport render (wheel pan/zoom) | 8.0 / 10.5 | 14 / 21 | 17 / 21 |
| Viewport frame interval; misses >25 ms of n | 16.7 / 16.7; 0 of 122 | 16.66 / 17.3; 1 of 110 | 25 / 69; 60 of 121 |
| Gesture move (plan + paint request) | 4.0 / 8.5 | 8 / 12 | 11 / 26 |
| Gesture commit | 10.2 / 13.7 | 11 / 14 | 22 / 26 |
| Reference retune plan / commit (40 dependents) | 1.8 / 17.5; 11.9 / 11.9 | 2 / 34; 15 / 21 | 3 / 44; 23 / 32 |
| Save (canonical encode + Blob) | 47.5 / 69.6 | 47 / 50 | 56 / 60 |
| Commit → IDB acknowledged (incl. 400 ms coalescing) | 446.3 / 453.5 | 426 / 430 | 427 / 517 |

Against the soft targets: every edit/gesture/retune p95 is ≤50 ms in all engines. Viewport rendering p95 ≤16.7 ms is met in Chromium only; Firefox (21 ms) and headless WebKit (21 ms, with 60 frame misses; headless WebKit on CI does not sustain a 60 Hz rAF cadence even between events) miss it on this shared runner. Save is an explicit export rather than an edit; its p95 is 50–70 ms. These are observations on a shared CI runner, not hardware guarantees. No full encode or IDB work happens per pointer event (save and IDB occur only on commit/export).

## Native audio
Native 48 kHz PCM (Chromium, PulseAudio null sink), same job: worst pitch errors 0.0542 cents (shape retune), 0.0446 (recovered/canvas/coordinator native), 0.0412 (identity), 0.0263 (transform), 0.0184 (quantize after IDB); onset 1 sample (persisted), 1.884 samples (standalone and multi-click); shared music/metronome clock onset difference 0 s; static 0.0000349, curve 0.0350 cents. All are within 0.5 cent and 3 samples. Native audio clock passes in Chromium, Firefox and WebKit once the sink exists (the earlier Firefox FAIL is the report-only probe before configuration).

## Executed CI on ff0037e
Core [47469903106](https://github.com/NickVuci/XenCore/actions/runs/47469903106) success: 359/359. Workstation [47469903088](https://github.com/NickVuci/XenCore/actions/runs/47469903088) success (job 145515683554, logs reviewed): unified unit Music 72, Audio 15, Transport 12, Rhythm 60, Workstation 95; persistence capacity; browser release with all host fixtures (IndexedDB, native canvas, file/recovery, tonal, identity, transform, integrated workflows) and interaction latency in Chromium, Firefox and WebKit; legacy, touch and B02.6e/B02.7 acceptance; Audio and Music native PCM render; portable offline release in all three engines; artifact upload. The standalone Xen Music workflow is path-filtered and was not re-triggered: `packages/`, `src/`, `public/` and workflows are tree-identical between 4b4fb1a (Music [47468347686](https://github.com/NickVuci/XenCore/actions/runs/47468347686) success) and ff0037e, and the same Music suite and PCM render ran in the Workstation job on ff0037e.

## Residual limitations
Physical iOS/Android gestures, real audio hardware listening and storage eviction are not certified by desktop emulation. Interaction timings come from shared CI runners. Firefox and headless WebKit do not meet the soft 16.7 ms viewport-render target there. Tolerance guards remain heuristic, not certified global bounds. Bound nonlinear time-domain conversion remains disabled as approved. Saved and loaded temperament provenance is preserved, with no arbitrary matrix editor. There is no per-knot identity.

## Release recommendation
B.03.6 meets all mandatory acceptance gates on ff0037e. Recommended as a candidate for the separate release/master review, which must also consider the residual limitations above, especially viewport rendering in Firefox and WebKit and physical-device checks. No merge, tag or version bump has been made.
