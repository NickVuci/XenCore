# Xen Rhythm — B.02.1

Pure, tuning-independent temporal mathematics. Reuses BigRational and explicit numerical evaluation from Xen Math; no audio, DOM or event-model dependency.

Exact temporal quantities accept safe integers, bigint or integer/fraction strings, returning canonical fraction strings. Signed positions and zero are valid; durations and BPM must be positive. Fractional Numbers are not silently rationalized. Numerical conversions are explicitly separate. BPM measures the caller's reference pulse, not necessarily a quarter note.

A cycle is immutable and JSON serializable: `{format:"xen-rhythm-cycle-v1",steps:["3/1","2/1","3/1"]}`. The initial limit is 256 positive steps. Onsets and total duration are derived exactly. Ordering and rotation are preserved. No accent, metre, note/rest or hierarchy is inferred. Phase is in [0, cycle duration); negative positions use mathematical floor. Cycle indices are decimal strings. An origin can shift phase.

## Example

```js
import {createRhythmCycle,cycleOnsets,cycleDuration,locateBeat,subdivideDuration,beatsToSecondsExact,evaluateRhythmValue} from './index.mjs';
const c=createRhythmCycle([3,2,3]);
cycleOnsets(c); // ["0/1","3/1","5/1"]
cycleDuration(c); // "8/1"
locateBeat(c,5); // cycle 0, step 2, phase 5/1
subdivideDuration(1,[2,1]); // ["2/3","1/3"]
evaluateRhythmValue(beatsToSecondsExact("7/3",120)); // approximate seconds
```

## API
- canonicalBeat, addBeats, subtractBeats, scaleBeats, compareBeats: exact arithmetic.
- beatsToSecondsExact, secondsToBeatsExact: exact constant tempo conversion.
- evaluateRhythmValue: explicit rational-to-number evaluation.
- beatsToSeconds, secondsToBeats: numerical conversion, reject nonfinite results and underflow.
- createRhythmCycle, validateRhythmCycle, cycleDuration, cycleOnsets, rotateRhythmCycle, locateBeat: cycle geometry.
- subdivideDuration: exact weighted partition.
- serializeRhythmCycle, deserializeRhythmCycle: versioned cycle JSON.

Run `npm --prefix packages/xen-rhythm test`. See the B.02 roadmap. No changes to the workstation UI or saved project schema.
