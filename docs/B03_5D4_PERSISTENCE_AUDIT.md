# B.03.5d.4 — Persistence acceptance audit
Status: FINAL ACCEPTANCE — full persistence architecture passed. B.03.5d.3 final acceptance recorded on 929e2bc. Scope remains headless; no UI or per-knot anchors.

## Audit findings and corrections
- Legacy input: reject aggregate >250000 native points before legacy reconstruction, matching v5 capacity rather than relying on post-allocation validation.
- Lossless export: an explicitly present empty pitch context is distinct from null, hence loss report now flags pitchContextOmitted and explicit flattening is required.
- Save requests: latest issued save token wins; older completions cannot mark newer request baseline, even on same revision. Save preference type must be a string.
- Recovery ordering: discard clears only queued snapshot present at start; a newer queued snapshot survives. Acknowledge orchestration queues current state if dirty flag or save format changed during storage transaction even when musical revision did not change.
- Browser: actual same-origin IndexedDB race, previous-generation restoration and rollback fixture now mandatory in Chromium, Firefox and WebKit, not inferred from portable legacy UI tests.

## Audit evidence to collect
Existing exact source recipes, deterministic native round trips, independent 2001-point oracle, nominal alias separation, near-compensation and collision rejection, explicit legacy migration/export, strict parser/budget tests, state machine, and persisted Chromium PCM are retained. New fixtures assert above corrections. Capacity runner measures six independent-process representative and near-limit absolute, symbolic and mixed-tempo files, with native/realized points, roots/references/members, bytes, decode wall time, heap delta, RSS delta and process high-water RSS. Mixed fixture has independent analytical 60–120 BPM oracle. Each fixture also checks deterministic encode/decode/encode. Peak RSS is whole process, not incremental heap peak. No absolute timing assertion on shared runners. Actual browser quota exhaustion remains out of scope; injected failure and real abort remain tests.

Final acceptance requires actual test logs, all mandatory CI workflows green on same code commit, and honest capacity limitations. No new schema version. Headless lifecycle remains opt-in, legacy visible app unchanged.

## Executed audit evidence
Expanded mathematical and capacity candidate 92ae0a21bf6a87dd9301228ffff6308ecc35a021: [Core 47454109499](https://github.com/NickVuci/XenCore/actions/runs/47454109499) success; [Music 47454109515](https://github.com/NickVuci/XenCore/actions/runs/47454109515) success, 68 Music tests twice, 15 Audio tests; 80 seeded native round trips and 8080 independent trajectory samples; native PCM displacement error 0.04454631885538259 cents, onset error 1 sample, interval and degree errors 0.016054874139551846 cents, detached error 0.001314169701347879 cents, independent absolute 0.001672367577523338 cents. All passed. Expanded workstation [47454109687](https://github.com/NickVuci/XenCore/actions/runs/47454109687) unit/build success including six capacity fixtures, 4000-operation state-machine oracle and new recovery ordering regressions. Capacity metrics not yet accessible from completed job logs; do not infer peak memory or runtime. Absolute near-limit 250000 knots and plus-one rejection, symbolic near-limit 64 roots/32 references/4096 members, mixed near-limit 16000 events. Latest browser-only test revision b76d29837a7157c20ae1e33740468810fb05cc8a adds full symbolic mixed-tempo recovery, exact native displacement and nominal identity, post-recovery retuning oracle and explicit flattening in each engine. [Core 47454203450](https://github.com/NickVuci/XenCore/actions/runs/47454203450) success; [Workstation 47454203378](https://github.com/NickVuci/XenCore/actions/runs/47454203378) success. No production code differs from 92ae0a2; standalone Music workflow is path-filtered, unified workstation runs the full Music and PCM suites on latest. Final acceptance recorded below after actual log inspection. No claims about worst-case peak memory or actual physical quota exhaustion.

## Final acceptance — 2026-12-04 Toronto
Verified both complete workstation runs 47454109687 and 47454203378. Latest browser-only fixture revision b76d29837a7157c20ae1e33740468810fb05cc8a passed Core and unified workstation; no production changes relative to 92ae0a2 with passing standalone Music. Unified gate re-runs Music/Audio/Rhythm/PCM. Actual log job 145463403082 confirms Chromium, Firefox, WebKit each restored full symbolic mixed v5, member b, index -1, displacement 12.5, selected knot 1, dirty true, linear-bpm tempo, native beat-preserving flattened export with null pitch context; max oracle error 0.012389733747113496 cents in each engine; CAS, prior-generation restoration, rollback and release gates passed.

Measured capacity, Linux x64 Node v22.23.5, two runs (92ae0a2 / b76d298):
| Case | Events / native / realized points | Bytes | Decode ms | Heap delta MiB | RSS delta MiB |
|---|---|---:|---:|---:|---:|
| Absolute representative | 10000 / 100000 / 100000 | 4854001 | 447 / 663 | 62.4 / 67.0 | 88.7 / 89.4 |
| Absolute near limit | 15625 / 250000 / 250000 | 11502696 | 860 / 1265 | 133.6 / 138.6 | 153.9 / 149.7 |
| Symbolic representative | 512 / 2048 / 2048 | 197172 | 103 / 162 | 5.0 / 6.4 | 9.2 / 12.7 |
| Symbolic near limit | 4096 / 32768 / 32768 | 2268170 | 594 / 865 | 43.3 / 28.1 | 76.1 / 66.8 |
| Mixed representative | 1000 / 5000 / 6500 | 348482 | 146 / 226 | 10.2 / 5.3 | 20.6 / 20.3 |
| Mixed near limit | 16000 / 208000 / 232000 | 12242596 | 1497 / 2293 | 138.9 / 138.4 | 171.1 / 171.6 |
Representative 10k/100k target <=2s met in both runs; near-limit mixed exceeds 2s in second run, not a hard acceptance criterion. Peak RSS includes whole process and fixture (mixed near-limit 290392 / 289484 KiB), not incremental peak memory. Retain current provisional caps, no guarantee for all valid documents. Further performance optimization optional; no schema/cap changes. Final acceptance of B.03.5d recorded; headless only, no physical quota exhaustion test, no actual UI migration.
