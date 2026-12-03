# B.01.9b — Layout and canvas navigation acceptance

**Status: closed at automated acceptance level, 2026-12-03.**

Verified source: `806bdcdffa2c1fb1e18c32a81556e70cef7ed63b`. Development branch: `b01-9b-layout-navigation`.
The B.01.9a verified checkpoint and B.01.8d v0.1.0 baseline remain unchanged.

## Verification evidence

- [Complete workstation verification](https://github.com/NickVuci/xen-tun-core/actions/runs/47162055137): success, including unified unit/build, browser/release and artifact upload.
- [Core verification](https://github.com/NickVuci/xen-tun-core/actions/runs/47162056125): success.
- Document grouping, precise viewport validation, Fit All/Fit Selection, axis wheels, ruler scrub/cancel and independent status passed in the source desktop browser.
- Emulated touchscreen axis controls, exact range, timeline scrub and unchanged project passed, alongside single and group selection, deletion/undo, marquee/additive selection, pan and pinch.
- Existing reference, editing, history, recovery, playback, synchronization and native rendered audio gates passed. Portable offline Chromium, Firefox and WebKit each passed startup, drawing, audio clock, stop, save/load and the exact range controls.

## Layout measurements

Desktop 1100 × 850 CSS px: canvas height 484.5 px, top 233 px. Emulated mobile 390 × 844 CSS px: canvas height 438.875 px. Both passed no-horizontal-overflow and time-controls-above/pitch-controls-left geometry assertions. Desktop document grouping passed. Canvas height is approximately 57% and 52% of the respective viewport heights, not necessarily the visible area without scrolling. These are layout checks, not physical-device ergonomic acceptance or measured before/after reductions in toolbar height.

## Performance and audio

Integrated 5,000-event / 50,000-point project: load 890 ms; four zooms 516 ms; visible events after zoom 984. Simulated 250 ms output delay: expected playhead 408.209 ms, displayed 410 ms. CI smoke measurements do not establish device latency or maximum project capacity.

The report-only Firefox native audio probe before provisioning the virtual sink reproduced the known headless environment failure. All required post-provisioning native audio checks and all portable browser tests passed. No new application failure requires correction. The GitHub Actions Node 20 deprecation warning remains non-blocking.

## Artifact

[Verified development build](https://github.com/NickVuci/xen-tun-core/actions/runs/47162055137/artifacts/15753169046).
GitHub-reported archive digest: `sha256:a3bd0f1b24d5173e2fe6f4a444b02a8e6b192ea19465588109795630374e0c27`.
Size: 33191 bytes; scheduled expiry 2027-03-03T17:24:43Z.
The build retains the existing v0.1.0 label and is a development checkpoint, not final v0.1.1. Repository access required.

## Remaining acceptance

Physical mobile testing and practical usability review remain outstanding. Preserve the decision that canceling a ruler scrub restores position but leaves playback paused. B.01.9c is the usability audit and final v0.1.1 release phase. No release tag, default branch merge, or public deployment was performed. This acceptance record is documentation only and does not alter the verified build.
