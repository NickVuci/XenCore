# B.01.9c/d — Integrated axis navigation and contextual organization acceptance

**Status: both milestones closed at automated acceptance level, 2026-12-03.**

Verified source: `957a73fe93cb6ddc39b06e19e3a152d2ae6e6d71`. Branch: `b01-9c-d-ux-organization`.
B.01.9b was already closed and documented at d283834; its verified checkpoint and earlier baselines remain unchanged.

## Verification evidence

- [Complete workstation verification](https://github.com/NickVuci/xen-tun-core/actions/runs/47167975884): success, including unified unit/build, native audio prerequisites, full browser/release and artifact upload.
- [Core verification](https://github.com/NickVuci/xen-tun-core/actions/runs/47167975620): success.
- Core 201/201 tests before and after bundle rebuild; model/history 22/22; audio lifecycle/clock/volume 12/12; transport 8/8; workstation unit suite 23/23, including navigator mathematics.
- B.01.9c: desktop viewport navigator pan, resize and keyboard; independent fitting, locate/reset, exact viewport validation, axis wheels, ruler scrub/cancel; emulated touch axis controls, exact range, timeline scrub and viewport navigator drag. Project identity/content regression passed.
- B.01.9d: document grouping, contextual properties, reference and retune placement, collapsed recovery menu, inspector collapse/expansion and unchanged project; existing recovery, editing, history, selection and keyboard regressions passed.
- Portable offline Chromium, Firefox and WebKit each passed startup, draw, real audio clock, stop and save/load, with exact viewport controls.
- No new required acceptance gate failed. The report-only Firefox probe before audio provisioning reproduced the known headless audio initialization problem; all three post-provisioning native probes passed. Node 20-based GitHub Actions deprecation warning remains non-blocking.

## Layout and performance

At the same desktop 1100 × 850 CSS-pixel viewport, B.01.9b measured canvas height 484.5 px and top 233 px; B.01.9c/d measured 544 px and top 215 px (height +59.5 px, +12.28%; top 18 px higher). Current desktop canvas width with properties open: 743 px; pitch-label gutter: 56 CSS px. At emulated mobile 390 × 844 CSS px, canvas height increased from 438.875 px to 447.3125 px (+8.4375 px). Both layouts passed no-horizontal-overflow checks. Height alone does not establish larger total plot area because the properties rail occupies width, nor do these checks establish physical-device ergonomics.

5,000 events / 50,000 points load 668 ms; four zooms 420 ms; 984 visible events. Move and delete 2,500 of 5,000 events: 10.12 ms backend smoke measurement. Simulated 250 ms output delay: expected playhead 408.209 ms, displayed 410 ms. Native Chromium PCM maximum tested curve error 0.0349831 cents; model-to-PCM maximum tested curve error 0.0211273 cents. Single CI measurements are not guaranteed capacity, physical latency or performance speedups.

## Artifact

[Verified development build](https://github.com/NickVuci/xen-tun-core/actions/runs/47167975884/artifacts/15760512036).
Archive digest reported by GitHub: `sha256:b42e97b946bd6ecf069c5b016679894fa6d37be73515624c886df10883e61211`.
Size: 36870 bytes; scheduled expiry 2027-03-03T17:55:47Z. Repository access required. Existing v0.1.0 label retained until B.01.9e release.

## Remaining acceptance and scope

B.01.9e is the revised final usability audit and v0.1.1 release phase, superseding the original B.01.9c release plan. Physical mobile testing, practical composition workflow and visual/ergonomic assessment are outstanding. Automated tests cover the stated exercised interactions, not every possible gesture, screen size, or browser-specific UI behavior. No musical backend/schema changes, release tag, default branch merge or public deployment. This record is documentation only and does not alter the verified build.
