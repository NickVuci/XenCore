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

`chordCatalogue` lists every chord in which any two notes are an interval of the 15-odd limit within the temperament's primes. Miracle has Nick's own catalogue, and the others are searched from their mappings (`chord-search.mjs`). The same search finds exactly Miracle's 1,250.

Where the octave is several periods, as in Pajara, there is a chain from each of them. A note of a chord is then one number that holds both its place in the chain and which period it is in (`chord-place.mjs`). With one period it is the place alone. `octaveNotes` gives a tuning's notes over an octave in these numbers, and `hexChordShapes` takes `periods`, so that it doesn't play a tritone for an octave.

To people, steps are numbered through the octave too. `guideLabelFor` takes the `periodIndex` of a member, `octavePeriods` says how many periods there are, and a board's keys have `root` for the root in any octave. The identity of a note is still its member and its period, so nothing about this is saved.

## Temperaments of your own

`temperamentFromCommas('81/80 126/125')` and `temperamentFromEqual(31, 41, 11)` answer with a key that every function here takes. When it is one of the catalogue's, that is the catalogue's key. Any other is `own:` with its primes and its mapping, such as `own:2.3.5:1,0,-4/0,1,4`, and is named for two equal divisions that make it, as in 31 & 41.

- With too few commas the answer is `more`: how many are missing, and some that would do. With too many it is `equal`: the one division that is left.
- Commas may have primes up to 13 and be up to 150¢ wide.
- A project already saves a tuning's mapping, so its file has not changed. Nothing is saved about the commas: `findTemperament` works them out again, in their simplest form.

## Commas as music

`commaPump(key, comma)` makes a progression whose roots move by simple intervals that add up to the comma. Kept just, each round ends a comma away. Tempered, it ends where it began. For 81/80 in meantone it is I vi ii V I.

- Each chord shares a note with the next, in tune. Among the ways round with the fewest moves that allow this, it is the one with the plainest chords and the shortest stretch of the chain.
- Every comma in the catalogue has one. For the eight commas of Miracle that Nick's study counted, the number of root moves is the same.
- `pumpNotes(pump, {rounds, tuning})` gives its notes, just or in the sizes of a tuning, and the `insert` edit puts them in a project.

## Not here yet

- Rank 3 and up.
