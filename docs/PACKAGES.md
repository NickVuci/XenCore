# How XenCore is put together

XenCore is one npm package, `xencore`, in five parts. Each part is a folder in `packages/` with one way in, its `index.mjs`, and uses only the parts named in the last column.

| Part | Import | What it looks after | Uses |
| --- | --- | --- | --- |
| Math | `xencore` | Exact ratios, equal divisions, scales, MOS, temperaments, notation, tuning files and continuous pitch. The audible range that everything shares (15–16000 Hz) is in `packages/xen-math/frequency.mjs` | nothing |
| Rhythm | `xencore/rhythm` | Exact beats, grids and collections of grids, phase, patterns, tempo maps, rhythmic editing | Math |
| Music | `xencore/music` | Notes and pitch curves, what pitch a note is bound to, strict reading and writing, and turning notes into voices for a sound engine | Math, Rhythm |
| Transport | `xencore/transport` | Playing, pausing, seeking, looping and the metronome, scheduled ahead on the sound engine's clock | Rhythm, Music |
| Project | `xencore/project` | The [project file](PROJECT_FILE.md), undo, every edit, recovery, tracks, guides, the tuning and rhythm models, [MIDI export](MIDI_EXPORT.md) | Math, Rhythm, Music |

The mathematics is TypeScript in `src/` ([how that is organized](ARCHITECTURE.md)), built into `public/xen-tune-core.browser.js`. That file is committed, and it is also what lessons load. The other four parts are plain JavaScript and are used as they are.

## What comes from outside

Nothing here makes a sound or draws anything. Two things are handed in:

- **Transport** is given a sound engine to schedule voices on, and reads its clocks.
- **Project** is given that engine's rules for what a valid instrument, automation lane, mix or sample is, through `useSoundRules()`.

[XenSound](https://github.com/NickVuci/XenSound) is that engine. [XenRoll](https://github.com/NickVuci/XenRoll) is the piano roll that shows and edits a project, and [XenStudio](https://github.com/NickVuci/XenStudio) is the app around both. All three install XenCore, and XenCore knows none of them: `architecture.test.ts` fails if a module or a test here imports one. A test that needs XenCore and sound belongs in XenSound, one that needs the roll in XenRoll, and one that needs everything in XenStudio.
