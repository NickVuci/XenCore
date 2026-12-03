# Xen Workstation v0.1.0 — B.01.8d release verification record

Date: 2026-12-03. Verified source commit: `3b59462cc0273968bfbe969ccfb94980143e7bc0`.
All automated release acceptance checks passed on that commit.

## Evidence

- Unified workstation verification: https://github.com/NickVuci/xen-tun-core/actions/runs/47107765072 (success).
- Core verification: https://github.com/NickVuci/xen-tun-core/actions/runs/47107764824 (success; 201 tests before and after rebuilding the mathematical browser bundle).
- Audio verification: https://github.com/NickVuci/xen-tun-core/actions/runs/47107765006 (success; 12 clock, lifecycle and volume tests plus legacy/frequency suites and native PCM).
- Music verification: https://github.com/NickVuci/xen-tun-core/actions/runs/47107764813 (success; 19 model/history tests and native model-to-PCM).

## Browser closure findings

The standalone native AudioContext probe used a trusted click, a real oscillator, and native audio processing, independently of Xen Audio and the workstation. Before provisioning PulseAudio, Firefox reported suspended state and zero processing-clock progress throughout the observation window. After a virtual 48 kHz output sink was installed, Firefox reported running state with 2.013333 s progress. The full portable Firefox test then passed. This reproduces a native environment dependency; the evidence does not establish that all Firefox resume failures on physical devices have the same cause.

WebKit's native processing clock advanced without the virtual sink (3.012789 s progress). However, the final output timestamp reported performanceTime 6463 ms against performance.now() 3435 ms, a discrepancy of 3028 ms. The old extrapolation could therefore clamp the audible position to zero. The corrected estimator rejects output timestamps more than 1000 ms from the performance clock and falls back to reported buffering latency. The post-provisioning native WebKit probe still showed a discrepancy of 3101 ms, and the actual portable workstation advanced its playhead to 1.02 s. This is evidence consistent with the clock-origin diagnosis; not a physical-device latency measurement.

All three portable tests (Chromium, Firefox, WebKit) passed file-origin startup, drawing, advancing native processing and visual playback clocks, stop, JSON export and reload, with no HTTP(S) requests. Default autoplay policies were retained in the native probe and portable suite. Existing Chromium interaction tests retain their original autoplay test configuration. No browser acceptance criterion was waived.

A blocked resume now has a configurable five-second timeout and explicit retry. The new regressions check timeout recovery, stale audition cancellation, and invalid output timestamps. The virtual sink is a CI output device, not a mocked clock or an application requirement.

## Integrated measurements (single CI run)

| Measurement | Result |
|---|---:|
| 500 events / 5000 points load | 71 ms |
| 12 viewport updates (500 events) | 391 ms |
| 5000 events / 50000 points load | 557 ms |
| 4 zooms (5000 events) | 306 ms |
| Visible events after zoom | 984 |
| Simulated 250 ms output delay: expected cursor | 408.209 ms |
| Simulated output delay: displayed cursor | 410 ms |
| Difference | 1.791 ms |
| Static pitch error | 0.0000348915 cents |
| Maximum tested audio curve error | 0.0349831 cents |
| Maximum tested model-to-audio curve error | 0.0211273 cents |

All interaction, touch emulation, persistence, reference, scheduling, editing and resource-management regression gates passed. The measurements are CI smoke tests, not maximum capacity or hardware latency certification.

## Verified portable artifact

- Name: xen-workstation-v0.1.0
- Artifact ID: 15721368031
- Download: https://github.com/NickVuci/xen-tun-core/actions/runs/47107765072/artifacts/15721368031
- SHA-256 (GitHub-reported artifact archive): 48081514deca4f2b2dcc03614a0c90e4a62e832d9de8363ac3c4e8c0e7a108a6
- Size: 28,638 bytes; not expired at verification; scheduled expiry 2027-03-03.
- Access requires repository permission. Extract ZIP and open index.html in a compatible browser.

The artifact is built from the verified source commit above. This record is a documentation-only follow-up; it does not change that build. No release tag, default branch merge or public deployment is performed. Physical desktop/iPhone/Android listening, usability, device latency and storage permissions remain unverified. GitHub also warned of deprecation of Node 20-based action versions; this did not fail verification and is future CI maintenance.
