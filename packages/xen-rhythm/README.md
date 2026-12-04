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

## B.02.2 — Reference grids

The public entry still exports the B.02.1 API. createReferenceGrid({period,origin?,levels?}) constructs immutable recurring layers. Each level has {id,role,steps,parentId?,accents?}; role is meter, group, pulse or subdivision. Steps exactly sum to period; parent, if supplied, must precede child and its boundaries must be preserved. The implicit cycle layer is reserved. Accent values are optional nonnegative exact weights, not sounded amplitudes.

```js
import {createReferenceGrid,equalReferenceLevel,subdivideReferenceLevel,referenceGuidesInRange,nearestReferenceGuide,referenceSpansAt} from './index.mjs';
const base=createReferenceGrid({period:7,levels:[
 {id:'group',role:'group',steps:[2,2,3],accents:[3,2,2]},
 equalReferenceLevel(7,7,{parentId:'group'})
]});
const swing=subdivideReferenceLevel(base,'pulse',{id:'swing',weights:[2,1]});
const grid=createReferenceGrid({period:7,levels:[...base.levels,swing]});
referenceGuidesInRange(grid,0,2,{levelIds:['pulse','swing']});
nearestReferenceGuide(grid,'1/3',{tie:'later'}); // beat 2/3
referenceSpansAt(grid,'13/3');
```

API: createReferenceGrid, validateReferenceGrid, serializeReferenceGrid, deserializeReferenceGrid, equalReferenceLevel, subdivideReferenceLevel (weights or weightsByStep), referencePhases, referenceGuidesInRange, nearestReferenceGuide, referenceSpansAt. Guide ranges closed; spans half-open; nearest ties default earlier. Max 32 levels, 256 steps/level, 4096 guides default and 65536 maximum. Exact count checked before allocation. No automatic accents or quantization. Read [research and design](../../docs/B02_2_RHYTHMIC_REFERENCE.md).

## B.02.3 — tempo mapping

See [research and design](../../docs/B02_3_TEMPO_MAPPING.md). Create a constant or piecewise tempo map with signed anchor and explicit step, linear-bpm or linear-period interpolation. Map beat positions to seconds and back. Exact forward/inverse/local-duration methods reject non-rational results; numerical methods explicitly evaluate finite Numbers. Reference structures and events remain independent.

```js
import {createTempoMap,beatToSecondsExact,secondsToBeatExact,beatToSeconds} from './index.mjs';
const map=createTempoMap({points:[{beat:0,bpm:60,interpolation:'linear-period'},{beat:4,bpm:120,interpolation:'step'}]});
beatToSecondsExact(map,2); // "7/4"
secondsToBeatExact(map,"7/4"); // "2/1"
beatToSeconds(map,4); // 3
```
