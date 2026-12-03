# B.01.9a — Selection and editing workflow acceptance

**Status: closed at automated acceptance level, 2026-12-03.**

Verified source: `e72050e1cb3dfe577f6f9e23aedc43230d22db00`. Development branch: `b01-9a-selection-workflow`.
The verified B.01.8d v0.1.0 baseline remains unchanged.

## Verification evidence

- [Complete workstation verification](https://github.com/NickVuci/xen-tun-core/actions/runs/47160191053): success, including unified unit/build, browser/release and artifact upload.
- [Core verification](https://github.com/NickVuci/xen-tun-core/actions/runs/47160190862): success.
- The full suite verifies selection geometry, atomic model group edits, undo/redo labels, cancellation, desktop marquee/additive selection, keyboard focus, emulated touch selection, group deletion/undo, marquee/additive selection, pan/pinch, existing interaction and recovery, native rendered audio, and offline portable Chromium/Firefox/WebKit startup, playback and file round trips.

## Touchscreen regression diagnosis

The earlier failed test cached the initial canvas coordinates across toolbar/layout changes. The corrected test recomputes coordinates from the live canvas and rendered event path and checks the DOM hit target before tapping.

The successful run logged initial canvas y=431 CSS px, current canvas y=405 CSS px (26 px upward displacement). The old tap hit the SVG canvas rather than an event; the recomputed tap hit the expected event ID. Selection then passed, enabled deletion, and preserved musical geometry. All subsequent touch tests passed. No application code was modified by the corrective commit and no acceptance check was waived.

The independent native Firefox diagnostic before the configured audio sink still reports the known headless environment failure; this is a report-only prerequisite investigation, not a failed acceptance gate. All required native audio probes after provisioning passed, as did all portable browser tests.

## Measurements

- Group model operation: move and delete 2,500 of 5,000 events in 11.23 ms.
- Integrated 5,000-event / 50,000-point load: 564 ms; four zooms: 313 ms; visible events after zoom: 984.
- Simulated 250 ms output delay: expected playhead 408.209 ms, displayed 410 ms.

Single CI measurements are not guaranteed performance limits or physical-device measurements.

## Artifact

[Development build from verified source](https://github.com/NickVuci/xen-tun-core/actions/runs/47160191053/artifacts/15754450193).
GitHub-reported archive SHA-256: `87bf5fd5d3a1f5637405e44a33b1c2f505da016393a7c9a0a11a6125d81ab7cb`.
The artifact retains the existing v0.1.0 build label. It is a development checkpoint, not the final v0.1.1 release. Repository access is required. Physical mobile-device acceptance remains outstanding. The Node 20 GitHub Actions deprecation warning remains non-blocking.

Next: B.01.9b, layout and canvas navigation. B.01.9c remains the final v0.1.1 release acceptance phase. No tag, default branch merge, or public release is made here.
