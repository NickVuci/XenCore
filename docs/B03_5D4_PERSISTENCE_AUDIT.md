# B.03.5d.4 — Persistence acceptance audit
Status: audit candidate. B.03.5d.3 final acceptance recorded on 929e2bc. Scope remains headless; no UI or per-knot anchors.

## Audit findings and corrections
- Legacy input: reject aggregate >250000 native points before legacy reconstruction, matching v5 capacity rather than relying on post-allocation validation.
- Lossless export: an explicitly present empty pitch context is distinct from null, hence loss report now flags pitchContextOmitted and explicit flattening is required.
- Save requests: latest issued save token wins; older completions cannot mark newer request baseline, even on same revision. Save preference type must be a string.
- Recovery ordering: discard clears only queued snapshot present at start; a newer queued snapshot survives. Acknowledge orchestration queues current state if dirty flag or save format changed during storage transaction even when musical revision did not change.
- Browser: actual same-origin IndexedDB race, previous-generation restoration and rollback fixture now mandatory in Chromium, Firefox and WebKit, not inferred from portable legacy UI tests.

## Audit evidence to collect
Existing exact source recipes, deterministic native round trips, independent 2001-point oracle, nominal alias separation, near-compensation and collision rejection, explicit legacy migration/export, strict parser/budget tests, state machine, and persisted Chromium PCM are retained. New fixtures assert above corrections. Capacity runner measures six independent-process representative and near-limit absolute, symbolic and mixed-tempo files, with native/realized points, roots/references/members, bytes, decode wall time, heap delta, RSS delta and process high-water RSS. Mixed fixture has independent analytical 60–120 BPM oracle. Each fixture also checks deterministic encode/decode/encode. Peak RSS is whole process, not incremental heap peak. No absolute timing assertion on shared runners. Actual browser quota exhaustion remains out of scope; injected failure and real abort remain tests.

Final acceptance requires actual test logs, all mandatory CI workflows green on same code commit, and honest capacity limitations. No new schema version. Headless lifecycle remains opt-in, legacy visible app unchanged.
