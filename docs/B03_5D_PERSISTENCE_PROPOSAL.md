# B.03.5d — Musical Pitch Identity Persistence: architecture proposal

**Status: APPROVED by user, 2026-12-04. Implementation staged.** The schema names, field choices, and budgets below are recommendations for explicit user approval. No runtime code, serializers, file migration, UI, or per-knot anchors are introduced in this stage. B.03.5c final acceptance is a prerequisite to implementing this proposal. Audited baseline: 13d6893 (CI tracked in B03_5C_REFERENCE_TRANSACTIONS.md).

## 1. Goals, scope and existing contracts

The musical document must preserve the entire editable composition, not merely playback. Pitch and time anchors are orthogonal. Absolute pitch remains the default for drawing, import and legacy files. An exact symbolic anchor is optional and requires explicit binding; snapping is not binding. A pitch anchor is a single event-level identity, not a field on each knot. The pitch coordinate is numerical cents above 1 Hz. Native-time interpolation is piecewise linear in cents, with a held tail; rhythmic coordinates are exact rationals. Derived seconds curves, audio events, guides, and dependency indexes are disposable.

Existing code reviewed: apps/workstation/{project-file,anchored-file,rhythm-document,reference,pitch-adapter,recovery,app}.mjs; packages/xen-music/{model,anchored,pitch-contour,pitch-dependencies,history}.mjs; src/{core/intervalValue,tuning/identity,tuning/collection,tuning/reference,scales/exactScale,temperament/mapping}.ts; Xen Rhythm tempo and collection validators. Current v1-v4 workstation files do not store the symbolic collection. The old legacy numerical period is not a symbolic period. The current pitch adapter's visible/targets selections are session-only. The current recovery wrapper stores a serialized document and dirty flag; its storage compare-before-write is not an atomic multi-tab CAS.

## 2. Alternatives

| Design | Benefits | Costs / failure modes |
| --- | --- | --- |
| A. Extend xen-workstation-v4 / add optional anchor fields | Small apparent change | Legacy strict validators reject; ambiguous canonical vs realized music; accidental stripping, no reliable version fence. Reject. |
| B. New versioned envelope with normalized pitch context and canonical native events | Explicit authority, no redundant sounded data, composable packages; straightforward legacy detection, dependency validation and exact round trips | Requires new codec, trusted rehydration factory and full format routing; source provenance needs explicit handling. Recommend. |
| C. Inline complete tuning/root snapshot per event | Self-contained event | Duplicate definitions, inconsistent retuning, bloated files and ambiguous shared root identity. Reject as native document. |
| D. Persistent graph of edit operations / history | Replay, possible collaboration | Replay semantics and versions become authoritative; complex crash repair and migration; unbounded history. Defer, not required for saving musical state. |
| E. Materialized exact inventory only | Simple, retains current pitch and nominal aliases | Cannot losslessly reconstruct tuning/scale/generator/temperament provenance or future scale operations. Useful explicit reduced export only, not native lossless save. |

Recommend B with source recipes rather than duplicating derived inventory. Exact source recipes reconstruct all currently supported reference variants and preserve nominal source IDs even when acoustically coincident. Do not infer recipes from a numerical projection.

## 3. Proposed format family and authority

Top-level format discriminator: xen-workstation-v5. Nested component formats: xen-pitch-context-v1, xen-music-v3 (new native pitch-event model, not a replacement for existing v2), existing xen-tempo-map-v1 and existing xen-rhythm-reference-v1 / xen-rhythm-collection-v1. A workstation envelope contains format, pitchContext (object or null), music, rhythm (object or null), and reference (legacy numerical settings in their exact existing four-field shape). No generic arbitrary extension bag in v5. Unknown required/optional fields, version tags or discriminants reject rather than being silently ignored. A format string is the version; no competing numeric version. No separate standalone music-v3 file until an envelope including its context has been specified; a bare v3 event list cannot resolve its dependencies.

Authoritative fields:
- pitchContext.roots: stable IDs and positive finite binary64 Hz; these are independent even at equal Hz.
- pitchContext.references: ordered reference definitions with explicit rootId, ref ID and source. Root Hz is derived from rootId for reference construction, not repeated in an active definition.
- music.tempoMap: exact existing Xen Rhythm data, nullable only when no beat events or rhythm references require it.
- music.events: ordered native events, no cached realized curve.
- rhythm: existing validated grid or collection, retaining all IDs, order, hierarchy, weights, origin, phase and accent data.
- reference: legacy numerical rootHz, periodCents, showGuides, snapEnabled; independent of symbolic root registry. Preserve to keep old freeform behavior, no implicit linkage or reconstruction.

Session-only: selection, viewport, current playback position, active snap targets/visible selections for the symbolic adapter, transient preview plans, undo/redo stacks, revision tokens, cached guides, dependency reports and realized music. Keep existing persisted legacy guide/snap booleans. Future persistent preferences require separately approved fields; no UI expansion. Full document means all canonical music and reference definitions, not session history. Saving does not change current history; opening a file starts a new history/revision namespace.

## 4. Exact numeric representation

Use existing canonical intervalValueKey strings: ascending prime terms "p:n/d" joined by semicolons; empty string is exact unison; e.g. "2:-1/1;3:1/1" is 3/2, "2:7/19" is seven steps of 19edo. No zero exponent, duplicate prime, composite base, negative denominator, non-reduced fraction, leading zeros, or alternative encoding. Integer fields (period indices, generator exponents, matrix entries) are canonical signed decimal strings ("0", "-1"; no + or -0). Rational beat/BPM/accents/tempo start strings are canonical reduced "n/d", d>0, with zero "0/1". Keep current rational units. Validate textual length before BigInt.

Finite JSON numbers are binary64 for absolute cents, displacement, offsets in cents, seconds, root Hz and amplitude. Shortest round-trip decimal encoding (ECMAScript JSON number serialization), normalize -0 to 0 as current constructors do; reject overflow, non-finite values, and underflow of a nonzero numeric token to zero. Do not reinterpret numerical cents or root Hz as exact musical ratios. Exact symbolic keys remain exact across machines; numerical realization is subject to explicit floating-point limits and test tolerances. Avoid storing frequency at each knot, approximate cents for exact anchors, or cached interval values in degree events.

## 5. Pitch context and provenance

Each reference has {id,rootId,source}; all IDs scoped as existing constructors: root and reference IDs unique in their respective namespace, nominal member IDs unique per reference, qualified position is (referenceId,memberId,periodIndex). Event IDs unique project-wide and retain legacy string semantics; do not silently rewrite IDs. Root frequencies of historical tuning provenance may differ from live roots and must not create an active binding.

Source variants (tagged union, strict keys):
1. tuning: {kind:"tuning",tuningId,period,origin,members:[{id,interval,label?}]}; period null = finite; origin is an exact interval key. Each member is a normalized exact interval. Construct via createTuningReference at active root Hz, then createTuningPitchReference. Preserve optional label, including empty string, and source tuningId.
2. scale: {kind:"scale",scaleId,recipe,transpose,modeRootDegreeId}; transpose is exact base origin, modeRootDegreeId is null for base or the current base acoustic-degree representative ID. Construct base from recipe, transposeExactScale, then createExactScaleMode if present; createScalePitchReference at active root. Never derive a mode root from nearest cents.
   - intervals recipe: {kind:"intervals",period,members:[{id,interval}]} — unreduced source intervals, preserve signed period reductions via constructors.
   - tuning recipe: {kind:"tuning",tuning:{id,rootHz,period,members:[{id,interval,label?}]},memberIds:[...]}; this nested tuning is historical provenance, its rootHz is independent and retained exactly. Construct source tuning, then createScaleFromTuning.
   - generator recipe: {kind:"generator",period,generator,seed,start,count}; exact interval keys, signed start and bounded integer count, reconstruct with createGeneratorScale. Nominal generated IDs derive from original signed exponents.
   - temperament recipe: {kind:"temperament",period,subgroup:[intervalKey,...],mapping:[[signedInteger,...],...],generators:[intervalKey,...],members:[{id,interval}]}; use createTemperamentSubgroup, createRegularTemperamentMapping, createTemperamentGeneratorTuning, createScaleFromTemperament. Preserve original subgroup basis ordering and mapping orientation; no silent simplification or re-basing.
Current exact scales contain sufficient provenance for these constructor families; encoder must prove recipe reconstructability, including base origin and mode root, all nominal IDs, source intervals, exact reduced intervals, period indices, generator and temperament coordinates. Do not infer or fabricate missing provenance; if a valid in-memory object cannot be represented losslessly, fail save with explicit diagnostic. Recipe extraction and equivalence tests are mandatory implementation work. New source variants require new supported schema version. Never serialize WeakSet membership or private memoized objects.

Nominal continuity is snapshot state: two members A and B remain distinct IDs if their intervals coincide. Retuning after load requires explicit retainReferenceIds or per-event detach/reassign policies exactly as in B.03.5c. No historical mapping log or tombstone requirement for v5; identity strings are scoped to this document and existing live snapshot, not globally immutable UUIDs. Reuse of a removed ID is permitted only as a new explicitly created definition, never inferred to revive prior events. No unresolved anchors in a saved snapshot. Undo/redo within a session keeps context and events together. Explicitly reject unsupported source/provenance, dangling bindings, accidental numerical collisions under the same root, or loss of precision.

## 6. Native music and event schema

music = {format:"xen-music-v3",tempoMap,events}. Events have {id,time,amplitude,pitch}. time is one of {kind:"seconds",start,duration} or {kind:"beats",startBeat,durationBeats}. For seconds knots use offsetSeconds; for beat knots use offsetBeats (canonical rational string). The pitch discriminator controls allowed fields:
- {kind:"absolute",knots:[{offsetSeconds|offsetBeats,pitch}]} — no anchor, displacement or reference requirement.
- {kind:"anchored",anchor:{kind:"interval",rootId,interval} OR {kind:"degree",referenceId,memberId,periodIndex},knotIndex,displacementCents,knots:[{offsetSeconds|offsetBeats,cents}]}.
knotIndex selects an existing native knot, whose cents offset must be exactly zero; other offsets may also be zero. Every event has at least one knot; first time zero; strictly increasing offsets within duration. Interpolation/held-tail semantics fixed for v3, no per-knot interpolation tags. For anchored contour, realized P=A+D+C(t), with A=1200log2(rootHz)+1200log2(interval). For degree, interval=origin * member * period^periodIndex; finite reference requires index zero. Absolute pitch at every knot is canonical if unbound. Retuning follows one identity; native timing never inverted. Numeric displacement can be nonzero and is preserved exactly as a binary64 value.

A new validated in-memory rehydration constructor is needed in pitch-contour.mjs that accepts native offsets, anchor, displacement, and zero knot index directly; it must use internal branding after full validation. Do not implement deserialization by realizing and rebinding: this could round offsets, displacements, or lose identity. No raw object spread into trusted WeakSet/WeakMap; use validated constructors and no setter side effects. Map absolute events to createSecondsEvent/createBeatEvent; then createPitchContourProject and createPitchDependencyHistory for full collision/trajectory validation. Verify exact anchor keys and native offset/time equality, including negative period indices. A bound event's anchor object never has an absolute variant; detach instead.

## 7. Representative JSON fixtures (design examples, not accepted by current runtime)

Mixed variable-tempo document: a degree-bound beat glide and an absolute seconds note, plus an interval-bound seconds event. Two degree names deliberately share an exact interval. A=240*4/3=320 Hz; first knot on the glide is 320*2^(12.5/1200) Hz; exact interval event is 180 Hz (240*3/2*2^-1), where the interval key itself is 3/4. Absolute pitch 10000 cents is not relative to any root.

```json
{
  "format": "xen-workstation-v5",
  "pitchContext": {
    "format": "xen-pitch-context-v1",
    "roots": [
      {
        "id": "root",
        "hz": 240
      },
      {
        "id": "other",
        "hz": 240
      }
    ],
    "references": [
      {
        "id": "ref",
        "rootId": "root",
        "source": {
          "kind": "tuning",
          "tuningId": "t",
          "period": "2:1/1",
          "origin": "",
          "members": [
            {
              "id": "a",
              "interval": "2:2/1;3:-1/1",
              "label": "A"
            },
            {
              "id": "b",
              "interval": "2:2/1;3:-1/1",
              "label": "B"
            }
          ]
        }
      }
    ]
  },
  "music": {
    "format": "xen-music-v3",
    "tempoMap": {
      "format": "xen-tempo-map-v1",
      "startSeconds": "0/1",
      "points": [
        {
          "beat": "0/1",
          "bpm": "60/1",
          "interpolation": "linear-bpm"
        },
        {
          "beat": "2/1",
          "bpm": "120/1",
          "interpolation": "step"
        }
      ]
    },
    "events": [
      {
        "id": "glide",
        "time": {
          "kind": "beats",
          "startBeat": "0/1",
          "durationBeats": "2/1"
        },
        "amplitude": 0.2,
        "pitch": {
          "kind": "anchored",
          "anchor": {
            "kind": "degree",
            "referenceId": "ref",
            "memberId": "a",
            "periodIndex": "0"
          },
          "knotIndex": 0,
          "displacementCents": 12.5,
          "knots": [
            {
              "offsetBeats": "0/1",
              "cents": 0
            },
            {
              "offsetBeats": "1/1",
              "cents": 600
            },
            {
              "offsetBeats": "3/2",
              "cents": 900
            }
          ]
        }
      },
      {
        "id": "absolute",
        "time": {
          "kind": "seconds",
          "start": 1.5,
          "duration": 0.5
        },
        "amplitude": 0.15,
        "pitch": {
          "kind": "absolute",
          "knots": [
            {
              "offsetSeconds": 0,
              "pitch": 10000
            }
          ]
        }
      },
      {
        "id": "interval",
        "time": {
          "kind": "seconds",
          "start": 2,
          "duration": 0.5
        },
        "amplitude": 0.15,
        "pitch": {
          "kind": "anchored",
          "anchor": {
            "kind": "interval",
            "rootId": "other",
            "interval": "2:-2/1;3:1/1"
          },
          "knotIndex": 0,
          "displacementCents": 0,
          "knots": [
            {
              "offsetSeconds": 0,
              "cents": 0
            },
            {
              "offsetSeconds": 0.25,
              "cents": -70
            }
          ]
        }
      }
    ]
  },
  "rhythm": {
    "format": "xen-rhythm-collection-v1",
    "grids": [
      {
        "id": "main",
        "grid": {
          "format": "xen-rhythm-reference-v1",
          "period": "2/1",
          "origin": "0/1",
          "levels": [
            {
              "id": "pulse",
              "role": "pulse",
              "parentId": null,
              "steps": [
                "1/1",
                "1/1"
              ],
              "accents": null
            }
          ]
        }
      }
    ]
  },
  "reference": {
    "rootHz": 220,
    "periodCents": 1200,
    "showGuides": true,
    "snapEnabled": false
  }
}
```

Scale source example (non-octave generator, transposed and modal):
```json
{"id":"tritave-scale","rootId":"root","source":{"kind":"scale","scaleId":"chain","recipe":{"kind":"generator","period":"3:1/1","generator":"2:1/1","seed":"","start":"-1","count":5},"transpose":"2:-1/1;3:1/1","modeRootDegreeId":"g-0"}}
```
Finite reference example:
```json
{"id":"finite","rootId":"root","source":{"kind":"tuning","tuningId":"finite-source","period":null,"origin":"","members":[{"id":"below","interval":"2:1/1;3:-1/1"},{"id":"root","interval":""}]}}
```
A finite degree position with periodIndex "-1" is invalid. An absolute-only v5 can use pitchContext:null, tempoMap:null, rhythm:null, and seconds events; no root is invented.

Legacy v4 fixture (existing shape):
```json
{"format":"xen-workstation-v4","music":{"format":"xen-music-v2","tempoMap":{"format":"xen-tempo-map-v1","startSeconds":"0/1","points":[{"beat":"0/1","bpm":"120/1","interpolation":"step"}]},"events":[{"anchor":"beats","id":"old","startBeat":"0/1","durationBeats":"1/1","amplitude":0.2,"pitchCurve":[{"offsetBeats":"0/1","pitch":10000}]}]},"reference":{"rootHz":220,"periodCents":701.955,"showGuides":true,"snapEnabled":false},"rhythm":{"format":"xen-rhythm-collection-v1","grids":[]}}
```
Migration preserves 701.955 as numerical cents, not an inferred 3/2. The event remains absolute; beat timing is untouched.

## 8. Migration and compatibility matrix

| Input | Read into working state | Default save |
| --- | --- | --- |
| xen-music-v1 | Existing loader, default legacy reference, seconds/absolute | Existing v1 workstation behavior |
| xen-workstation-v1 | seconds/absolute, legacy reference | v1 if representable |
| xen-music-v2 / workstation-v2 | existing mixed native anchors and tempo, all pitches absolute | existing v2 behavior |
| workstation-v3 | retain single rhythmic grid, native music and legacy pitch reference | v3 if representable |
| workstation-v4 | retain entire rhythm collection, native music and legacy reference | v4 if representable |
| proposed workstation-v5 | full pitch context and mixed native events | v5, no implicit downgrade |
| unknown versions | reject with unsupported-version message | none |

Use legacy decoders unchanged; migration constructs new in-memory state from them and copies native numbers and rational strings, no conversion of old beat events to seconds. Retain document format preference outside canonical music. No file rewrite on load. Keep v1-v4 default save routing when no new state is used and edits are representable; transition to v5 explicitly when a persisted pitch context, anchored event, or other v5 feature is requested (even unused reference definitions must be retained). New UI routing later: no implicit upgrade caused by snap, numerical pitch movement or loading old file. Native import/export module can be exercised headlessly first; actual app integration gated separately. For oversized legacy input, preserve existing safe files and fail clearly before allocation on new resource limits; assess real corpus before choosing final limits.

Lossless down-export: only if target supports all canonical state (no nonempty pitch context or anchored event, and no unsupported rhythmic/time state); require user-chosen target. Flattened copy: explicit opt-in, never mutates source or marks it saved. For v2-v4 flatten pitch anchors to current native absolute contours retaining tempo, exact beats and supported rhythm; drop symbolic context only with report. For v1 additionally realize temporal anchors under current tempo using existing bounded warp; lose rhythm/tempo semantics and exact beat coordinates. Reject if target cannot represent geometry or audio bounds; don't silently clamp. Report number of bound events detached, references/roots removed, nominal identities and retune behavior lost, affected temporal anchors, rhythm data omitted, warp tolerance and measured/estimated limitations; do not promise exact sound under nonlinear tempo flattening. If output is lossless report zero semantic losses.

## 9. Validation and resource budgets (proposed)

Phase 0: strict UTF-8 text, max 32 MiB encoded document, token-aware bounded parse, reject duplicate keys including escaped-equivalent names, depth>64, >2,000,000 JSON tokens; don't trust JSON.parse alone to detect duplicates. Reject dangerous own property names __proto__, constructor, prototype at record level. No eval or dynamic code. Use closed records, exact discriminants and allowlisted fields; report path and stable error code. Limit string lengths before parsing BigInt; root/reference/member IDs existing 64-char limit, event IDs proposed 1024 UTF-8 bytes (legacy longer IDs require explicit diagnostic rather than silent truncation). Rational beat numerators/denominators proposed <=4096 bits each, preflight intermediate work and bound resulting fractions; old temporal parser itself currently has no text-size budget. Canonical integers, nonnegative where required, no fractional indices; sign and range before allocation. Preserve original input if rejected.

Phase 1: build normalized symbolic context via constructors, share prime proofs and factorization budget globally across distinct keys. Existing parseIntervalValueKeys limits: 513 keys per batch, 4096 terms per batch, 1 MiB key text, prime proof work 100000, input 4096 bits, exponent 256 bits, per-value 256 terms, expanded size 65536 bits, depth 64/nodes 2048. Do not reset factor budget merely by batching malicious input. Propose document-wide 16,384 distinct interval keys, 131,072 decoded terms, 8 MiB key text, 2,000,000 prime trial operations, 1,000,000 exact comparisons, plus existing local constructor limits (64 roots, 32 references, 4096 collection members, 16384 collection inventory terms, 512 tuning/scale members and 4096 source terms, +/-1,000,000 signed period/generator positions; temperament limits as implemented: dimension 16, ambient primes 32, input 128 bits, intermediate 512 bits, work 200000). Global shared accounting must be added to core decode/build path, including exact reduction and temperament work; cap aggregate intermediate BigInt work before expensive arithmetic, not just output size. Proposed limits subject to capacity benchmark; never weaken existing local limits. Repeated recipes across references count toward total work, cache exact verified immutable definitions only within decode.

Phase 2: native music max 16384 events, 16384 absolute knots/event, 4096 bound knots/event, 250000 total native knots and total realized points (existing aggregate cap); existing 4096 tempo points, BPM [0.001,1000000], 32 rhythm grids, 32 levels/grid, 256 cycle steps/level. Validate exact tempo and hierarchy using current constructors. No beat event or rhythm grid without tempo. Validate second and beat start/duration, knot ordering, finite amplitude [0,1], numeric time distinctness and audio clock representability. No per-knot identity fields.

Phase 3: resolve every anchor, run dependency collision check, full native and warped trajectory bounds and audio adapter. Enforce existing audible 15–16000 Hz for playable contours; extrema at native knots with held tails, additionally verify realized tempo warp and clock precision. Preserve exact alias coincidence; different exact intervals under a shared root must not collapse numerically. Precision checks are conservative binary64 guards, not certified bounds. A legacy file that historically loaded but is unplayable must receive a clear validation error if opting into v5; do not silently alter it. Bound work for realized warps and aggregate validation. Failure at any phase returns structured diagnostic (path, code, bounded human explanation), no partial document.

Phase 4: canonical serialization order: fixed field ordering, preserve semantically ordered arrays (events, reference collection, roots, source members as normalized by constructors, rhythm layers, subgroup/mapping basis), deterministic ordering of any explicitly unordered intern table if added later. UTF-8 without BOM, no timestamp in document, canonical compact JSON, canonical numeric tokens, no cache. Same validated state produces byte-identical output; decode(encode(state)) reconstructs equivalent native state and exact provenance, not same JS object identity. Encode validates representability and resource budgets as well as decode, no unreadable file emitted. Round-trip determinism is scoped to same schema, binary64 representation and canonical ordering; do not demand identical cross-browser audio samples.

## 10. Atomic loading, history and recovery

Pure codec (math/context, native music, workstation envelope) separate from stateful IO. Proposed operations: encodePitchDocument, decodePitchDocument, analyzeLegacyExport, exportLegacyCopy. Names tentative. Decode in isolated candidate, no live callbacks, audio or history state until all checks succeed. At commit check load request generation and live document revision (stale if edits or another load occurred), dirty replacement policy, then stop current scheduling and atomically swap full document/context/music/rhythm/legacy settings and new history namespace. Failed parse, stale load or cancelled replacement leaves current project, playback, dirty flag, redo stack and recovery untouched. Audio side effects after successful commit; stop/rebuild transport must use existing lifecycle semantics. Save: snapshot immutable revision, serialize and validate before writing; successful manual export marks that snapshot baseline only if current revision still matches. Browser download request is not proof of durable disk write; UI wording must not overclaim.

Recovery v1 wrapper can embed the new versioned document string; preserve reading old wrapper. Recommend a new opt-in transactional recovery backend using IndexedDB single readwrite transaction for compare-and-write of generation + document + dirty flag + timestamp, retaining last valid previous generation if quota allows. Keep legacy slot readable; do not delete/overwrite unresolved recovery until explicit successful restore or discard. If existing localStorage backend retained, label its compare-before-write race honestly (not multi-tab atomic CAS); use exclusive Web Locks where supported or disable concurrent autosave on unsupported browsers. No silent fallback that overwrites other sessions. Restore validates same as file load; corrupt or unsupported recovery retained for download/diagnosis; don't overwrite with empty project. Quota, private mode and storage disabled: keep working copy intact, report manual export required. Revision tokens, plans and history not persisted; recovery opens fresh session. Proposed recovery backend choice requires approval, not implemented.

## 11. Test and acceptance gates for implementation (not executed in this proposal)

A. Exact round trips: every root/member/qualified position, origin, finite vs periodic, negative index, exact ED exponents, rational keys, scale recipes of all four kinds (transposed/modal, provenance, temperament aliases, source tuning root differing from active root). Compare structural exact keys and all nominal IDs, not only realized frequencies. All constructor output families must be demonstrably representable or explicitly rejected without data loss.
B. Native curve preservation: middle/last anchor knot, nonzero positive/negative displacement, repeated zero offsets, held tail, tiny resolvable differences, seconds and beats, arbitrary freeform pitches. Native binary64 values identical after round-trip (canonical zero normalization), rational beat strings identical; exact interval compose/invert after load; retune, detach and reassignment reproduce pre-save semantics. Independent oracle: 19edo, JI, tritave, finite, modal origins and variable BPM/period ramps, mixed anchors, exact and near-compensating root changes. >=2001 dense positions per ramp fixture at .025001 cents for .025-cent warp; record maximum actual error.
C. Identity continuity: collapse A/B exactly, save/load, re-separate with explicit continuity, root IDs equal Hz but distinct, no nearest reassignment; rejected missing members/invalid period/removed roots/precision collapse; undo/redo and stale/forged/reentrant plan semantics after reopening.
D. Legacy fixtures: standalone music v1/v2 and workstation v1-v4, empty/mixed/large/non-octave numerical period, single and concurrent rhythm grids, hierarchy/accent/exact BPM interpolation. Verify old output shape when representable, no implicit binding or migration; exact native coordinates and pitch, audio parity. Explicit lossless down-export and flattened copy report; source history/dirty state unaffected.
E. Hostile inputs: duplicate JSON keys, invalid UTF-8, malformed fractions/BigInt keys, composite prime, enormous numbers/denominator, duplicate IDs, missing references, wrong root, unknown field/version, invalid zero knot, non-increasing time, forged derived data, malicious prototype keys, resource cap +/-1 tests and global budget aggregation. Fuzz deterministic seeded generation and parser/constructor mutations; no hangs, unbounded allocations, partial writes or state changes. Benchmark near-max normal documents and adversarial rejection; log time/peak memory on named CI platform; provisional target <=2s decode and <=256 MiB incremental heap for representative 10k-event/100k-knot fixture, not a claim or absolute timeout.
F. Atomic IO/recovery: failed load preserves current project, history, playback and dirty state; competing loads and edits invalidate stale candidate; save baseline race; corrupt recovery, quota, simultaneous tabs, stale generation, explicit restore/discard. Use independent mocks and browser storage integration. Require deterministic bytes after second canonical round trip, preserve source input when rejected.
G. Native audio: Chromium 48 kHz OfflineAudioContext under variable tempo, independent analytic integral/inverse, >=200 cycles for glides, maximum cycle-average pitch error <0.5 cents, onset <=3 samples, silence after defined release, compare anchored/reassigned/detached and legacy absolute notes. Native PCM is not physical listening or sample-identical browser guarantee. Full Core, Xen Music, Xen Audio, Xen Rhythm, transport, workstation unified unit/build, Chromium/Firefox/WebKit browser and portable-release gates (where currently supported) on exact implementation commit; no skipped mandatory tests; record URLs and counts.

## 12. Proposed staged implementation after explicit approval

5d.1: strict envelope/codec and shared validation budgets, source recipe reconstruction; no event or UI changes. 5d.2: canonical native event rehydration and document round trips, migration/export report; 5d.3: headless atomic loading/recovery integration and concurrency audit, no new controls; 5d.4: full CI and documentation; 5e: separate integrated architecture audit. B.03.6 UI remains a later approval stage. A change to field names, version semantics, or loss policy after approval requires documented review, not hidden migration.

## 13. Approval decisions

A. Adopt normalized v5 workstation envelope / music-v3 / pitch-context-v1, preserving legacy versions? Recommend yes.
B. Persist source recipes with full provenance rather than materialized-only reference inventory? Recommend yes.
C. Keep native numerical values as binary64 JSON numbers, exact values as canonical strings? Recommend yes.
D. Keep undo/redo, preview plans, viewport and symbolic snap preferences session-only; preserve existing legacy reference booleans? Recommend yes.
E. Require explicit upgrade and explicit flatten-to-copy with loss report? Recommend yes.
F. Use proposed bounded strict decoder, budget values provisional pending benchmarks and backward compatibility audit? Recommend yes.
G. Adopt IndexedDB generation-checked transactional recovery, with legacy read support and no unsafe multi-tab fallback? Recommend yes; or keep existing recovery wrapper/storage behavior with explicit concurrency limitation.
H. Implement direct validated rehydration plus staged headless integration only, leaving UI and per-knot anchoring excluded? Recommend yes.

No schema implementation authorized by this proposal. Approval must be explicit.

## Approval record
All eight decisions A–H explicitly approved on 2026-12-04; no additional requirements. Begin 5d.1 only. Provisional budgets remain subject to benchmarking. This approval does not authorize UI expansion or per-knot anchoring.
