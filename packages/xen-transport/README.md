# Xen Transport — B.01.8a

Reusable transport for continuous seconds and pitch; no DOM, scale or MIDI policy.
Uses Xen Music's audio-event adapter and Xen Audio's two clocks.

```js
import {createXenTransport} from './packages/xen-transport/index.mjs';
const transport = createXenTransport({audio, onChange: console.log});
await transport.play(project); // call from a user gesture
await transport.seek(1.25, project);
transport.pause();
transport.stop();
transport.dispose(); // releases transport resources; audio engine ownership stays with caller
```

- One validated project snapshot per playback run; seek clips curves at their correct pitch.
- Default lookahead 250 ms, timer 25 ms, initial lead 50 ms. Initial data conversion
  happens before anchoring. Only imminent voices are allocated, with a maximum
  of 256 new events per scheduling window and an audio engine cap of 512 allocated
  voices. Sustained voices and release tails remain until natural cleanup.
- Processing clock schedules samples; audible output clock estimates UI position.
  No backwards visual jitter except deliberate seek or underrun rewind.
- Revision checks invalidate pending preparation, timers, groups and context changes.
  Interruption pauses; explicit Play restarts from the held position. Late but still
  sounding events enter the original curve at the correct elapsed pitch; a fully
  missed note pauses and rewinds to that onset, with an explicit error. Excess
  density pauses without silently dropping or stealing voices.
- `snapshot()` returns state, position, duration, remaining unscheduled events,
  and statistics (scheduled, late, missed, peakBatch). `currentPosition()` samples
  the audible clock. `onChange` reports state transitions; `onNotice` reports late notes.
- `setTimer` / `clearTimer` injection allows deterministic tests. No real-time
  guarantee when JavaScript is blocked; no new looping or musical features.
- Existing project schemas remain unchanged. No device-specific latency
  measurement is claimed. Portable Firefox/WebKit issues remain a separate
  release-compatibility task.

Run `npm --prefix packages/xen-transport test`. The fake-clock stress case
schedules 10,000 events over 500 seconds without allocating real audio nodes.
Chromium UI and rendered PCM regressions test the actual audio engine separately.
