# B.01.9e — Foundational workstation closure

Status: implementation and automated acceptance complete; v0.1.1 packaging verification required after the version-only follow-up. Local date: 2026-12-03 (CI timestamps: 2026-12-04 UTC).

Verified functional source: `5d61d64fa51b2f863f1b8ea8a99903d57a54a8b9`, branch `b01-9e-usability-refinement`. B.01.9a–d acceptance records and the v0.1.0 baseline remain unchanged.

## Evidence

- [Unified workstation verification](https://github.com/NickVuci/xen-tun-core/actions/runs/47242930257): success.
- [Core verification](https://github.com/NickVuci/xen-tun-core/actions/runs/47242930182): success.
- Core 201/201 tests before and after rebuilding the browser bundle; music/history 22/22; audio 12/12; transport 8/8; workstation unit tests 25/25.
- Desktop editing, reference, selection, history, recovery, transport, numerical ranges, independent viewport navigators, keyboard shortcuts, canvas focus, pointer and control tooltips, compact axis alignment and project roundtrip all passed.
- Emulated touch drawing, selection, group deletion/undo, marquee, additive selection, axis controls, ruler scrubbing, pan, pinch and viewport navigator passed.
- Native audio prerequisites after provisioning and portable Chromium, Firefox and WebKit offline playback/save/load passed. Artifact upload succeeded.
- The earlier desktop failure was a stale test attempting to click an intentionally hidden direction button; the corrected suite exercises the keyboard navigation instead. The report-only Firefox probe before virtual audio provisioning still fails; the required configured probe passes. No acceptance gate is waived. The Node 20 GitHub Actions deprecation warning remains non-blocking.

## Measurements

Desktop 1100 × 850 CSS px: canvas top 198 px, height 561 px, width 803 px, 56 px frequency gutter; no horizontal overflow. Endpoint fields and pitch navigator aligned within 0.013 CSS px in this test. Mobile emulation 390 × 844: canvas height 472.625 px, no horizontal overflow. Load 5000 events/50000 points 903 ms; four zooms 460 ms; visible events 984. Group move/delete 2500 of 5000 events 20.34 ms. Native curve maximum error 0.0349831 cents; model-to-audio curve maximum error 0.0211273 cents. These are single CI measurements, not physical-device usability or performance guarantees.

## Verified artifact and version designation

The verified functional checkpoint's artifact is [15792646525](https://github.com/NickVuci/xen-tun-core/actions/runs/47242930257/artifacts/15792646525), name `xen-workstation-v0.1.0`, 43,322 bytes, SHA-256 `508b7ba45c35abe097178b5a7cdb177f4dc2aece152655b0e59ff4f7cc31e800`, expiry 2027-03-04T01:22:30Z. Repository access required. The old label is preserved in that immutable artifact. The closure follow-up changes only workstation version labels (HTML, portable README, artifact name and workstation documentation); no engine, editing, storage schema or behavior changes. The fresh v0.1.1 package must pass the workflow before it is called a verified release. No public deployment, default branch merge or release tag is performed.

## Development handoff

Freeze standalone piano-roll refinement after this checkpoint. Move to the existing larger-project B.02 roadmap, without redefining its scope here. Resolve data loss, pitch/timing errors, broken essential operations and integration blockers when encountered. All other interface improvements go into the rolling [UX backlog](WORKSTATION_UX_BACKLOG.md); review them after musical milestones. Physical desktop composition evaluation and physical mobile/audio tests are deferred acceptance work, not evidence of completed hardware certification. The integrated MVP is the appropriate point for a broad UX redesign.
