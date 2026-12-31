# Temperaments, tunings and scales

Three choices, each on its own:

| Choice | What it is | In code |
| --- | --- | --- |
| Temperament | A mapping: which commas are nothing, and how far along a chain of generators each interval is | `TEMPERAMENTS`, `catalogMapping` |
| Tuning | A size for the period and the generator | `temperamentTunings`, `ownTuning` |
| Scale | How much of the chain there is, and how much of it is below the root | `scaleCounts`, `scaleBelow` |

`temperamentValues(key, tuning, count)` is what `planRail` and `tuningSpec` take. The names are exported by `xencore/project`, from `packages/xen-project/temperament-model.mjs`.

## Tunings

- **CWE** and **WE** weigh all intervals. CWE has pure octaves, and WE tempers them too.
- **Minimax** and **Least squares** fit an odd limit: 9 for temperaments up to 7, 11 for 11, 15 for 13, and 5 for 5. Octaves are pure.
- **Equal divisions** up to 99 whose patent val supports the mapping. One whose steps are all found in a smaller one, such as 62 beside 31 in Miracle, is left out.
- **Pure** ones make one interval exact. Meantone with a pure 5/4 has the generator `5^(1/4)`.

A size that was worked out is kept to 0.0001¢, as a power of two such as `2^(1166469/12000000)`. The others are exact. A project saves only the sizes: `identifyTuning` reads back what they are called, so the file has no field for it.

`minimaxTuning`, `targetLeastSquaresTuning` and `edGeneratorSteps` in `xencore` do the work. They agree with the Temperament Lab for all 47 temperaments, and with George Secor's (18/5)^(1/19) of 1975.

## Notes keep their place

A note of a temperament is a place in its chain. `placeNotes` finds the places before a change of tuning, and `placeCommand` makes the `place` edit that puts the notes on them again:

- Going over the octave line on the way doesn't move a note by an octave.
- A note of one pitch is tied to its place. In 10-EDO, Blackjack's 21 notes have 10 pitches, and going back to 72-EDO they are 21 again. The tuning then keeps all 21 members, and no copy of XenCore from before this can open such a project.
- Glides, and notes on a track with a root of its own, get their new pitches without being tied.
- `sameTemperament` says whether places mean the same in two tunings. Between different temperaments they don't.

## Chords

`chordCatalogue` lists every chord in which any two notes are an interval of the 15-odd limit within the temperament's primes. Miracle has Nick's own catalogue, and the others are searched from their mappings (`chord-search.mjs`). The same search finds exactly Miracle's 1,250. A temperament whose period is part of an octave, such as Pajara, has no list yet.

## Not here yet

- Temperaments of your own, from commas or from two equal divisions. `mappingFromCommas` and `joinVals` can already make them, but a project can only name those in the catalogue.
- Rank 3 and up.
