# B.03.5c — Reference Dependency Transactions and Atomic Retuning
Status: implementation complete; final integrated acceptance pending. Predecessor B.03.5b accepted on ed4c60e (record 1c34b9b).

## In-memory contract
The transaction session owns immutable context + native event snapshots and a monotonic revision. Indexes enumerate event dependencies by stable root, reference, qualified nominal member and signed position; absolute events have no dependency. Exact aliases are not merged. A replacement of a reference object with the same ID requires explicit nominal continuity (retainReferenceIds); this is a caller assertion, not inferred from acoustic similarity. Root association changes require explicit per-event action even if frequencies coincide. Removed roots/references/members or invalid period indices reject unless handled explicitly. Reference changes without affected events are permitted. A caller can supply a complete validated target context; construction of tuning/scale references remains in the mathematical core.

Actions: detach realizes the old native contour as absolute; reassign requires a validated target identity and explicit preserve (keep sounded pitch via displacement) or follow (keep displacement and move with anchor). Both reuse the original immutable offsets rather than reconstructing them from rounded numerical coordinates. Retained events follow the same symbolic identity; all events, including absolute ones, remain in native time. Exact coincidences are valid, but distinct exact anchors under a shared root resolving to identical binary64 anchor pitch reject. No nearest-member fallback or silent clamping.

Preview validates all dependencies, complete trajectories, numerical precision, timing, tempo mapping, and audio representability before exposing a candidate. Commit checks session-owned plan token, source snapshot, context and monotonic history version; consumed plans, cross-session plans, undo/redo ABA, and intervening musical/tempo edits reject. Undo/redo restore the context and native events together. Ordinary edit transactions cannot change context. The existing pure B.03.5b retune helper remains available for compatibility; consumers needing reference-change policy/history must use this session. No UI or persistence changes.

Tests: independent ratio/tempo oracle (2,001 samples), nominal collapse/separation, exact signed positions, removal and reassignment policies, multiple roots, mixed anchors, failed atomic edits, stale/forged/consumed/cross-session plans, ABA, undo/redo. Native Chromium PCM fixture now commits, undoes and redoes a root retune before exact transposition and rendering a variable-tempo beat glide and independent absolute seconds note. CI results not yet claimed.

Additional adversarial audit: reject reentrant transactions from edit callbacks, explicitly test distinct exact anchors that collapse to the same binary64 coordinate, and allow compensating root/degree changes. Native PCM also covers degree collapse, separation, explicit interval reassignment and reference removal with seconds-event detachment.

## Executed CI evidence — 2026-12-04
Initial implementation b879c481a71b15101c550c19352364991564ccb2: Core [47449258092](https://github.com/NickVuci/XenCore/actions/runs/47449258092) passed; Music [47449258079](https://github.com/NickVuci/XenCore/actions/runs/47449258079) passed 48 tests twice, 15 Audio tests and native Chromium PCM. Maximum anchored contour error 0.016054874139551846 cents, independent absolute note error 0.001672367577523338 cents. The native fixture exercised atomic commit, undo, redo and variable tempo. The independent 2,001-position mathematical oracle passed.

Hardened implementation 28f744a5d6d083ddaa1be846c25b2ba2643134f1:
- Core [47449356597](https://github.com/NickVuci/XenCore/actions/runs/47449356597): success, 351 tests twice.
- Music [47449356654](https://github.com/NickVuci/XenCore/actions/runs/47449356654): in_progress. Both unit suite steps and Audio unit suite completed successfully. PCM evidence: Latest degree-transaction PCM fixture has not yet completed.
- Workstation [47449356638](https://github.com/NickVuci/XenCore/actions/runs/47449356638): in_progress. Unified unit and build step passed; browser/release gate must complete.

Do not record final acceptance until the hardened commit's remaining mandatory gates complete successfully.
