# Xen Music — B.01.4

A pure versioned musical event model and audio-event adapter for the freeform
workstation. Reuses B.01.2 continuous-pitch mathematics from the checked-in
browser ES module and B.01.3's direct-frequency audio contract. No new runtime
dependencies or copied pitch formulas. Browser and Node ES modules can import
these files from the repository; packaging for independent publication is deferred.

## Canonical schema

```ts
type PitchPoint = { offsetSeconds: number; pitch: number };
type MusicalEvent = {
  id: string;
  start: number;
  duration: number;
  amplitude: number;
  pitchCurve: PitchPoint[];
};
type MusicalProject = { format: 'xen-music-v1'; events: MusicalEvent[] };
```

Start and duration are continuous seconds; offsets are relative to event start.
Pitch is absolute cents above 1 Hz, **not relative to a musical root**. A one-point
curve is a held note; multiple points interpolate linearly in cents, and the last
pitch holds until the event ends. Every event is one independent voice; overlapping
events and identical pitches are legal. Amplitude is a linear gain in [0,1],
not MIDI velocity or perceived loudness. Default note gain is .14.

The format contains no scale, MIDI, tempo, beats, period, tonic, track or canvas
state. Reference/constraint settings will be introduced separately in B.01.6.
The model does not quantize or round data. All pitches must convert to positive
finite numerical Hz; the audio adapter additionally enforces the donor audio
frequency range (15–16000 Hz). Actual device Nyquist validation belongs to Xen Audio.

## API

Import from `packages/xen-music/index.mjs` (or `model.mjs` for model-only use).

| Function | Behavior |
| --- | --- |
| createNote({id,start,duration,pitch,amplitude?}) | Constant pitch event |
| createEvent(event) | Validates and detaches arbitrary pitch curve |
| createProject(events?) / validateProject(project) | Validated detached project |
| pitchAt(event, offsetSeconds) | Interpolate a pitch inside an event |
| slicePitchCurve(event, offsetSeconds) | Remaining curve, rebased to zero |
| addEvent(project,event) | Insert a unique event |
| replaceEvent(project,id,replacement) | Replace curve/other properties, preserve id |
| removeEvent(project,id) | Delete event |
| moveEvent(project,id,{deltaSeconds?,deltaCents?}) | Shift time and pitch |
| resizeEvent(project,id,duration) | Stretch/compress entire contour in time |
| setAmplitude(project,id,amplitude) | Change gain |
| projectDuration(project) | Latest event end, zero for empty project |
| serializeProject(project) / deserializeProject(json) | Validated versioned JSON |
| toAudioEvents(project,{audioStartSeconds?,fromSeconds?}) | Convert remaining project pass into audio-clock events |

Canonical events, points, arrays and projects are deeply frozen. Untrusted input is validated and detached once; canonical values are reused. Edits share unchanged events and copy the outer array only on commit. Direct mutation of canonical objects is no longer supported; use editing functions. No-op replacements return the original project. Unknown
ids, duplicate ids, negative starts, nonpositive durations, invalid values and
non-increasing offsets are errors, not silent corrections. IDs are supplied by
the caller. Event order is retained in JSON; audio output sorts by onset then id.
Unknown schema versions and extra fields are rejected instead of silently losing
data. Per-project event and per-event point limits are each 16384.
Resize means stretch, not crop. Direct curve edits use replaceEvent.
Serialization uses ordinary JSON floating-point round trips, not fixed-decimal formatting.

## Audio integration

```js
import {hzToPitch} from '../../public/xen-tune-core.browser.js';
import {createXenAudioEngine} from '../xen-audio/index.mjs';
import {createNote,createEvent,createProject,toAudioEvents,serializeProject} from './index.mjs';

const project = createProject([
  createNote({id:'n1',start:.1,duration:1,pitch:hzToPitch(317.25)}),
  createEvent({id:'glide',start:.25,duration:2,amplitude:.12,pitchCurve:[
    {offsetSeconds:0,pitch:hzToPitch(220)},
    {offsetSeconds:2,pitch:hzToPitch(880)}
  ]})
]);
const json = serializeProject(project);
const audio = createXenAudioEngine();
// Invoke from a user gesture.
await audio.prepare();
const events = toAudioEvents(project,{audioStartSeconds:audio.currentTime()+.05});
audio.scheduleFrequencyVoices(events,{groupId:'transport'});
```

The adapter is pure; it does not start audio or own transport state. The optional
fromSeconds maps a project position onto audioStartSeconds (both default to zero).
Expired notes are omitted; active curves are clipped at the interpolated pitch.
The same Hz path is scheduled by Xen Audio. If floating-point clock precision
collapses an event or curve point, conversion throws. Unplayable pitches throw
rather than being silently clamped (exact bound representations are normalized).
Audio release tails remain an audio-engine concern.

## Verification

`npm --prefix packages/xen-music test` uses Node's test runner for model and actual
audio API integration tests. From repository root, run npm ci and npm run build:web
to regenerate the mathematical bundle; CI tests both the checked-in and rebuilt
bundle. The integration workflow also bundles the real packages and renders them
in Chromium OfflineAudioContext at 48 kHz. It checks serialized-project playback,
seeked glides, overlapping fixed tones and silence after release.

Not included: UI, drawing tools, selection/undo history, transport loop/lookahead,
scale snapping, tuning metadata, waveform effects, MIDI, or consumer migration.

## B.01.8b editing

`shiftedEvent` and `stretchedEvent` transform one event for drag previews; commit with `replaceEvent`. `findEvent` searches by ID. `projectDuration` and `projectPointCount` use cached canonical metadata. `createEditHistory` accepts a validation/normalization callback for immutable document snapshots and groups each commit as one undoable transaction. See `history.mjs`. No project schema change.

B.01.9a: `replaceEvents(project, replacements)` and `removeEvents(project, ids)` validate the entire operation before returning one immutable project; preserve unchanged event identities, order and no-op identity. Duplicate replacement IDs or unknown IDs reject the transaction. Duplicate deletion IDs are harmless. History snapshots additionally expose `undoLabel`, `redoLabel` and `lastAction`; these are transient and not serialized.

## B.02.4 — explicitly anchored events

See [design and research record](../../docs/B02_4_MUSICAL_EVENT_INTEGRATION.md). The v1 API remains unchanged. New mixed-time v2 projects contain seconds-anchored legacy events and exact beat-anchored curves with an explicit tempo map. Use createAnchoredProject, createBeatEvent, createSecondsEvent, withProjectTempo, anchorEventToBeats, anchorEventToSeconds, realizeAnchoredProject and toAnchoredAudioEvents. Nonlinear realization adaptively refines the pitch trajectory, default 0.1 cent ideal-arithmetic tolerance. New serialization reads v1 music without quantization and writes v2. The freeform editor still uses v1; explicit document migration and realized export are provided separately. No new dependencies.

## In-memory pitch contours (B.03.5b)
See [architecture and acceptance criteria](../../docs/B03_5B_ANCHORED_CONTOURS.md). Absolute events remain the default; bind explicitly, realize or detach in native time. This API is not a persisted project format.

## Reference dependency transactions (B.03.5c)
Use createPitchDependencyHistory for context replacements, explicit nominal continuity, detach/reassign, preview/commit, undo/redo and revision checks. See [contract](../../docs/B03_5C_REFERENCE_TRANSACTIONS.md).
