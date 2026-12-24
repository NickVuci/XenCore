# MIDI export

`exportMidi` in [`xencore/project`](../packages/xen-project/midi-export.mjs) turns a project into a file for a DAW, with a report of everything MIDI could not carry. It reads the project and never changes it. XenStudio's **Export** menu is built on it. There is no MIDI import.

| Mode | File | How pitch is carried | For |
| --- | --- | --- | --- |
| MPE | `…-mpe.mid` | Every note on its own channel with its own pitch bend, ±48 semitones unless chosen otherwise (the MPE standard) | MPE synths, such as Surge XT, Vital and Pigments, in Bitwig, Live 11 or later, or Reaper |
| Split tracks | `…-split.mid` | One ordinary track per voice with its own pitch bend, ±2 semitones unless chosen otherwise (what most plugins expect) | Any plugin, one instance per track |
| Notes + tuning files | `…-tuning.zip` with `.mid`, `.scl`, `.kbm`, `.tun` and `README.txt` | No bend. Each key is one degree of the tuning in the Tuning panel | Synths that load Scala or AnaMark files, or MTS-ESP |

Both modes with pitch bend carry glides. The bend range can be ±2, 12, 24, 48 or 96 semitones. It is written into the file, but many plugins ignore that, so the synth has to be set to the same range by hand.

## Decisions

The code refers to these by number.

| No. | Decision |
| --- | --- |
| B08-D01 | Three modes, chosen by Nick. There is no plain 12-EDO export, because it would throw away the pitch. |
| B08-D02 | Export starts from the same realized notes, in seconds and cents, that the sound engine plays. |
| B08-D03 | One file of format 1 with 960 ticks per beat. The first track has the name, time signature and tempo. Without a tempo map the file is at 120 BPM and keeps clock time. |
| B08-D04 | Beat 0 is tick 0, so bar lines line up in the DAW. If the project starts before beat 0, tick 0 is the start instead. A tempo ramp becomes 32 steps per beat, each the exact average over its step, so every step boundary falls at its exact time. |
| B08-D05 | A time signature is written only when the grid `main` is one of the quick metres (2/4, 3/4, 4/4, 5/4, 6/8, 7/8). Other grids are not exported. |
| B08-D06 | MIDI 69 is 440 Hz. With bends, the key is the whole note nearest the middle of the note's pitch range, so a glide uses the range evenly. A glide becomes bends every 10 ms. A bend wider than the range is limited, and the report says what range it needs. |
| B08-D07 | A new note takes the voice that has been silent longest, so a release tail is least likely to be bent by the next note. MPE uses 15 channels, and a 16th note at once goes to another MPE track. Split tracks allow 128 voices per instrument. Beyond that the oldest note is cut short and reported. |
| B08-D08 | Tracks follow the instruments and take their names. A project without instruments becomes one group called Notes. |
| B08-D09 | With tuning files, each note goes to the nearest degree. The root is key 60, moved by whole periods if the music would run off the keyboard. Reported: notes more than 0.01¢ from a degree, glides (exported as their first pitch) and notes shortened because the same key sounds again. The tuning files come from the same writers as every other tuning export ([M.09](M01_09_MATHEMATICS.md#m08m09--integration-and-files)). |
| B08-D10 | Velocity is `1 + 126·√(amplitude / loudest amplitude)`. Sound automation and the mix are not exported. The report counts the notes that have automation. |
| B08-D11 | No other package is needed. The zip is written here, uncompressed. |

## How far it has been checked

The tests read every file back with a separate reader that shares no code with the writer. On 6 December 2026, 2,716 notes from 17 projects were compared with what the sound engine plays. The largest differences were 0.29¢ with MPE at ±48, 0.02¢ with split tracks at ±2, and 0.25 ms in time, tempo ramps included.

**Not tried yet:** a real DAW or synth. Reaper, Live and Bitwig each need an import and a listen. Live and Bitwig treat an imported MPE file differently from live MPE. If one of them drops the bends, use split tracks there.
