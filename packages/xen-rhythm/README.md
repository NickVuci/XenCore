# Xen Rhythm — B.02.1–B.02.5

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

Run `npm --prefix packages/xen-rhythm test`. See the B.02 roadmap. B.02.1 alone did not change the workstation UI or saved project schema.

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

## B.02.5 — Projected guides and snapping

```js
import {createReferenceGrid,equalReferenceLevel,createConstantTempoMap,projectBeat,projectRhythmicGuides,snapRhythmicTime} from './index.mjs';
const grid=createReferenceGrid({period:4,levels:[equalReferenceLevel(4,8,{id:'eighths',role:'subdivision'})]});
const map=createConstantTempoMap(120);
projectBeat(map,'1/2'); // {beat:'1/2', seconds:0.25, exactSeconds:'1/4'}
projectRhythmicGuides(grid,map,0,1); // closed elapsed-seconds range, five unique positions
snapRhythmicTime(grid,map,0.38).beat; // '1/1'
```

Public APIs: `exactBeatFromNumber(number)` gives the actual binary64 rational; `projectBeat(map,beat)` retains exact beat identity and returns numerical seconds plus exactSeconds (null when unavailable); `inverseProjectedBeat(map,seconds)` returns an exact inverse where available, otherwise the rational representation of the evaluated numerical beat. `projectRhythmicGuides(grid,map,start,end,{levelIds,maxGuides})` uses closed elapsed-seconds bounds, bounded enumeration, and rejects collapsed projections. `snapRhythmicTime(grid,map,seconds,{levelIds,direction,tie,minSeconds,maxSeconds})` chooses eligible immediate bracketing guides in elapsed time; earlier is the default tie, directions are nearest/previous/next. It does not search beyond those brackets to satisfy remote bounds: callers needing that behavior must deliberately move the query to the allowed region or use a future extended query API. Exact guide beats are retained even under non-rational tempo ramps. No sound or event mutation in these APIs.

Related layers: Xen Music provides `changeTemporalAnchor` and `quantizeAnchoredOnsets`; Xen Transport provides `metronomeAudioEvents`; the workstation handles optional controls and v1/v2/v3 serialization. These are not dependencies of Xen Rhythm. The current reference grid has one common period and origin; multiple independent grids are B.02.6. See [B.02.5 design and acceptance](../../docs/B02_5_RHYTHMIC_EDITING.md) and [B.02.5b audit](../../docs/B02_5B_BASELINE_AND_MULTI_GRID_AUDIT.md).

## B.02.6a — Concurrent reference grids

`createReferenceCollection([{id,grid}, ...])` combines existing immutable grids, each with its own period and origin. It uses the new `xen-rhythm-collection-v1` format. `validateReferenceCollection`, `serializeReferenceCollection`, `deserializeReferenceCollection`, `withReferenceCollectionGrid` (replace or append), `removeReferenceCollectionGrid` preserve explicit identities and order. No grid is privileged. `collectionGuidesInRange(collection,start,end,{selection,maxGuides,maxCandidates,maxMembers})`, `nearestCollectionGuide(collection,beat,{selection,direction,tie})`, `collectionSpansAt(collection,beat,{selection})` return exact beat-domain results. Selection is `'all'` (default), `'none'` or an array of `{gridId,levelId}` pairs (empty means none); unknown/duplicate pairs reject. Coincident guides merge geometry but retain all source members with gridId, local levelId, cycleIndex, phase and accent. Nearest returns null on an empty selection. Range limits count unique positions (4096 default, 65536 max), per-grid candidates (65536 aggregate max) and member records (262144 aggregate max), with exact aggregate preflight before allocation. No common supercycle is constructed. See [design and acceptance](../../docs/B02_6A_CONCURRENT_REFERENCES.md).

## B.02.6b — Exact phase and alignment

`commonRepetitionPeriod(periods)` returns the exact labelled common period or null for empty input. `intersectPeriodicPhases([{period,origin},...])` returns `{phase,period}` with phase in `[0,period)` or null if incompatible/empty. `cycleStartAlignment(collection,{gridIds})` selects cycle starts. `guideCoincidenceFamilies(collection,{selection,maxWork,maxFamilies})` intersects guide unions across selected grids, returning common period and exact phase families preserving source members. `guideCoincidencesInRange(collection,start,end,{selection,maxResults,maxMembers,maxWork,maxFamilies})` enumerates closed signed range after exact count preflight. `nearestGuideCoincidence(collection,beat,{selection,direction,tie,maxWork,maxFamilies})` returns inclusive nearest/previous/next coincidence or null. `collectionSelectedLevels(collection,{selection})` exposes immutable resolved selection. No common cycle enumeration or elapsed-time/audio policy. See [design and bounds](../../docs/B02_6B_PHASE_ALIGNMENT.md).

## B.02.6c — Pattern construction and transformation

`createGroupedReferenceGrid({pulses,groups,origin?,groupAccents?,pulseAccents?})` partitions contiguous exact pulse durations by positive integer group counts. `appendReferenceSubdivision(grid,parentId,{id,role?,count|countsByStep|weights|weightsByStep,accents?})` atomically appends one exact refinement; supply exactly one mode. `createPulseReferenceCollection({period,origin?,streams:[{id,count,phase?,accents?}]})` builds equal-span polyrhythmic pulse streams. For polymetre use existing independent grid collection. `transformReferenceGrid` and `transformReferenceCollection` accept `{factor?,pivot?,shift?}` for positive rational affine coordinate maps, preserving weights and IDs. `rotateReferenceGrid(grid,phase)` rotates every explicit layer and accent vector at a common boundary while retaining origin; arbitrary phase translation is a separate affine shift. All return existing grid/collection formats, no event or audio policy. See [audit and examples](../../docs/B02_6C_PATTERN_CONSTRUCTION.md).

## B.02.6d — Selective projection

`projectCollectionGuides(collection,map,start,end,{selection,maxGuides,maxCandidates,maxMembers})` projects selected guides into a closed seconds range. `snapCollectionTime(collection,map,seconds,{selection,direction,tie,minSeconds,maxSeconds})` returns the exact guide with projected seconds, or null when no eligible guide exists; remote bounds are supported. See [design](../../docs/B02_6D_SELECTIVE_EDITING_SCHEDULING.md). Related Xen Music prepared onset-edit and Xen Transport concurrent-metronome APIs do not change the legacy interfaces.
