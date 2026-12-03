# B.01.7 integration and release audit — v0.1.0

## Scope and implementation findings

| Finding | Resolution |
|---|---|
| Cursor recalculated validated project duration every animation frame | Cache duration when committed music changes |
| Pointer samples rebuilt the entire SVG event layer synchronously | Batch SVG paint to animation frames and replace via document fragment |
| Seeking while playing at or beyond project end restarted the score | Stop at requested position, do not auto-restart |
| Guide toggle and unit switching discarded unapplied input | Preserve draft fields; convert draft period on unit switch |
| Invalid final drag could commit a previous valid preview | Clear invalid preview and reject gesture if final update fails |
| Clicking resize handle on imported sub-25-ms event extended duration | No-op grip click preserves imported duration |
| Page hide left transport animation state active | Stop transport and all voices |
| Unbounded import size and aggregate point count | 32 MiB import limit, 250,000 total stored points |
| Source hosting susceptible to module MIME/root failures | Retain verified Python launcher; add portable offline HTML build |

The versioned project schema and shared engine APIs are unchanged. No tuning,
scale, synthesis or composition features have been added.

## Release acceptance

CI runs existing mathematical regression tests, model and audio suites, reference
tests, source-browser interaction tests, the 500-event/5000-point smoke test,
and a portable release smoke test in Chromium, Firefox and WebKit. It reruns
native Chromium PCM audits for Xen Audio and Xen Music using the unchanged shared
packages. Review actual workflow results rather than assuming a test passed
because it appears here. The portable artifact is uploaded only after verification.

## Remaining limitations

- Desktop browser engines and emulated touch are not physical iOS/Android tests.
- No human listening/usability study or real-device latency measurements.
- Full project cloning and SVG geometry construction still happen during edits;
  the smoke workload is not a real-time capacity guarantee.
- Single-pointer input, continuous interpolated curves, no loop/lookahead transport.
- Audio range 15–16000 Hz subject to Nyquist; 25 ms minimum newly drawn note.
- Explicit JSON saves; no autosave or recovery history.
- Release artifact is private/repository-access dependent; no public site or
  default branch merge is performed by this milestone.

## Playback synchronization correction

The original playhead used AudioContext.currentTime, the processing clock, which
can lead audible output. The playhead now uses Xen Audio's audibleTime() estimate:
getOutputTimestamp mapped to performance.now(), or currentTime minus reported
baseLatency and outputLatency when timestamps are unavailable. Scheduling still
uses the processing clock, including the existing 50 ms lead. No arbitrary fixed
offset is added. The playhead holds during suspension and does not regress on jitter.
The unit tests and Chromium synthetic 250 ms lag regression verify timing logic,
not physical speaker/headphone latency. Physical output and display timing remain
unmeasured, especially wireless hardware.
