# XenCore: where it stands

Updated 23 December 2026. The [master plan](https://github.com/NickVuci/IntroToXen/blob/main/PROJECT_GUIDE.md) has the order of work for the whole platform. This page has what concerns XenCore. [XenSound](https://github.com/NickVuci/XenSound/blob/main/docs/STATUS.md) and [XenStudio](https://github.com/NickVuci/XenStudio/blob/main/docs/STATUS.md) have pages of their own, and [XenRoll's guide](https://github.com/NickVuci/XenRoll#readme) covers the piano roll.

## What is here

| Area | State | More |
| --- | --- | --- |
| Exact intervals, just intonation, equal divisions, scales, MOS, regular temperaments, notation, tuning files (M.01–M.09) | Done | [Exact tuning and analysis](M01_09_MATHEMATICS.md) |
| Rhythm: exact beats, grids, phase, patterns, tempo maps (B.02) | Done | [How it was worked out](B02_XEN_RHYTHM_ROADMAP.md) |
| Pitch: concurrent tunings, notes bound to a degree or interval, retuning (B.03) | Done | [How it was worked out](B03_XEN_TONAL_ROADMAP.md) |
| Playback position: play, seek, loop, metronome | Done | [Transport](../packages/xen-transport/README.md) |
| The project file, undo, edits, tracks, guides, recovery | Done. Here since 23 December 2026, from XenStudio | [The project file](PROJECT_FILE.md) |
| MIDI export: MPE, split tracks, tuning files (B.08.1) | Done. Nobody has imported a file into Reaper, Live or Bitwig yet | [MIDI export](MIDI_EXPORT.md) |

Every change to the library gets a version tag, from `v0.1.0` on.

## Next, from the master plan

- Move Generalized Tonnetz's temperament catalog in here (phase 1).
- Agree on one project format with IntroToXen's old Studio files (`.xenproj.json`), with a converter if saved lesson work needs one (phase 1). There is a first converter on XenStudio's branch `claude/import-xen-project`, written before the code moved here.

## Known problems

- `isMv2` and `isMv3` only count step sizes, so they accept scales that are not of maximum variety 2 or 3. Use `analyzeExactScale(scale).maximumVariety`.
- `commaBasis` returns a correct basis that can be far from the usual commas. For 7-limit pajara it gives 50/49 and 2197265625/1977326743. To show commas to people, use the catalog's.
- `parseNotationAuto` refuses `7\12`. `parseExactInterval` reads it.
- `complexity/approx` and `scales/complexity/scaleMetrics` are empty.

## Not scheduled

Each of these needs Nick's go-ahead.

- Newer build and test tools (Vitest 5, esbuild 0.28, ESLint 10, typescript-eslint 8). `npm audit` lists 13 advisories, all in these tools and none in the library itself.
- Clear out about 20 stale `TODO` lines and empty `…Spec` types in `src/`. The types are public names, so removing them is an API change.
- Bind single points of a curve to a pitch, not only whole notes.
