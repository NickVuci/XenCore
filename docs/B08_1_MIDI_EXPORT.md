# B.08.1 — MIDI export

**Status:** Implemented on branch `claude/midi-export`; awaiting owner review.
**Date:** 2026-12-06.
**Requested by:** the owner, 2026-12-06: export workstation projects to MIDI for use in a DAW with any VST. The owner chose three modes (MPE, split tracks with pitch bend, notes with tuning files) and the target DAWs Reaper, Ableton Live and Bitwig.
**Supersedes:** the B.03 roadmap's deferral of "MIDI/MPE … interchange format work during foundational stages" and the B.07 non-goal "MIDI", for export only. There is no MIDI import.
**Project schema:** unchanged. Export reads the committed document and never edits it; the document state line is unchanged after an export.

## 1. What the user sees

A **MIDI** menu sits beside Save and Load. It offers three formats, a pitch-bend range and **Export MIDI**. After an export the menu states what was written and everything MIDI could not carry exactly.

| Mode | File | Pitch | For |
|---|---|---|---|
| **MPE** | `xen-workstation-mpe.mid` | Per-note channel pitch bend, default ±48 semitones (the MPE default) | MPE synths (Surge XT, Vital, Pigments, Kontakt …) in Bitwig, Live 11+ or Reaper. Exact pitches and glides. |
| **Split tracks** | `xen-workstation-split.mid` | One ordinary track per voice, each on its own channel with pitch bend, default ±2 (most VSTs' default) | Any VST: one instance per track. |
| **Notes + tuning files** | `xen-workstation-tuning.zip` holding `.mid`, `.scl`, `.kbm`, `.tun` and `README.txt` | No bend; each key is one degree of the tuning panel's tuning | Scala, `.tun` or MTS-ESP-aware synths. Needs a tuning in the tuning panel. |

The bend range offers ±2, 12, 24, 48 and 96 semitones. The range is written into the file as RPN 0 on every channel used, and the report reminds the user to set the synth to match, since many VSTs ignore RPN.

## 2. Decisions

| ID | Decision |
|---|---|
| B08-D01 | Three export modes, chosen by the owner. Plain 12-EDO export is not offered: it discards the pitch the workstation exists to keep. |
| B08-D02 | Export starts from the realized project (`realizePitchContourProject`), the same seconds-and-cents trajectories the audio engine plays. Symbolic identities are not re-derived. |
| B08-D03 | Format 1 SMF, 960 PPQ. Track 1 is the conductor (name, time signature, tempo). Without a tempo map the file is 120 BPM and clock time is preserved. |
| B08-D04 | Beat 0 of the tempo map is tick 0, so bar lines line up in the DAW. If clock time 0 falls before beat 0 (start seconds > 0), tick 0 is clock time 0 instead. Step segments map to single tempo events. Linear-BPM and linear-period ramps become 32 constant-tempo steps per beat, each the exact average over its step, so every step boundary keeps its exact clock time. Seconds-anchored and beat-anchored notes both go through the same seconds → beat → tick mapping. |
| B08-D05 | Time signature: written only when grid `main` matches a Rhythm bar metre preset (2/4, 3/4, 4/4, 5/4, 6/8, 7/8). Custom grids and other grids are not exported. |
| B08-D06 | Pitch: MIDI 69 = 440 Hz. In the bend modes the key is the nearest whole note to the centre of the note's pitch range, so a glide uses the bend range symmetrically. Glides become pitch bends sampled every 10 ms along the linear-in-cents curve, deduplicated. Bends wider than the range are clamped and reported with the range they would need. |
| B08-D07 | Voices: a note takes the voice that has been silent longest, so release tails are the least likely to hear the next note's bend. MPE uses a lower zone (MCM RPN 6 = 15 on channel 1, members on 2–16). More than 15 simultaneous notes spill onto another MPE track rather than cutting notes short. Split mode allows up to 128 voices per instrument; beyond that the oldest note is shortened and reported. |
| B08-D08 | Tracks follow XenSound instruments: one MPE track (or one set of voice tracks, or one plain track) per instrument, named after it. Projects without instruments export one group named Notes. |
| B08-D09 | Tuning mode maps each note's first pitch to the nearest degree of the tuning panel's tuning. The root is key 60, moved by whole periods if the music would leave 0–127. Notes more than 0.01¢ from a degree, glides (exported as their first pitch) and overlapping same-key notes (shortened) are reported. `.scl` lists the degrees in cents, with the period as a ratio when it is one. `.kbm` maps one degree per key with the root frequency on the reference key. `.tun` (AnaMark) gives all 128 keys, in whole cents under `[Tuning]` and to 10⁻⁶ cent under `[Exact Tuning]`. |
| B08-D10 | Velocity is `1 + 126·√(amplitude / loudest amplitude)`. XenSound automation, modulators and mix are not exported; notes carrying automation are counted in the report. |
| B08-D11 | No new dependency. The zip is a stored (uncompressed) archive written in `midi-export.mjs`. |

## 3. Files

- `apps/workstation/midi-export.mjs`: pure model; SMF, tuning-file and zip writers.
- `apps/workstation/midi-panel.mjs`: the menu.
- `apps/workstation/index.html`, `style.css`, `app.mjs`: menu markup, styling and a three-line wiring with a binary download helper.
- Tests: `tests/midi-export.test.mjs` (unit), `tests/midi-browser.mjs` (browser; registered in `browser.mjs` for every engine), `tests/midi-reader.mjs` (an independent SMF and zip reader shared by both, with no code in common with the writer).
- `scripts/ci-plan.mjs`: the two modules and the reader join the isolated Workstation UI paths.

## 4. Verification

| Check | Result |
|---|---|
| `node --test apps/workstation/tests/midi-export.test.mjs` | 8/8 pass: MPE zone set-up and exact 22- and 31-EDO pitch (≤ 0.3¢), glide bends, stepped tempo ramps keeping clock time (≤ 2 ms) with beat notes on exact ticks, 7/8 signature, split-voice monophony and channels, bend-range and MPE overflow reports, instrument tracks, 13-EDT tuning files against the sounding pitch, availability |
| `node --test 'apps/workstation/tests/*.test.mjs'` | 157/157 pass |
| `node --test scripts/ci-plan.test.mjs` | 10/10 pass |
| `midi-browser.mjs`, Chromium | Pass: disabled state, defaults (±48, ±2), chosen range written and kept, downloads read back, tuning zip contents, document state unchanged, no page errors |
| `native-canvas-browser.mjs`, Chromium | Pass |
| `file-recovery-host-browser.mjs`, Chromium | **Fails locally on this branch and identically on unmodified `master`** (timeout waiting for `#inspector`), so it is an environment difference, not this change. Left to CI. |
| Firefox, WebKit | Not run locally (not installed); CI's full scope covers them |
| Seventeen showcase projects × MPE and split, read back independently, matched note by note against the realized project | 2,716 notes: worst pitch error 0.29¢ (MPE ±48 resolution; split ±2 ≤ 0.02¢), worst onset/offset error 0.25 ms, including the project with tempo ramps |

## 5. Not verified

- **Real DAWs and synths.** No DAW was available. Import into Reaper, Live and Bitwig and playback through an MPE synth, a non-MPE VST and an MTS-ESP/Scala synth need the owner's own listening test. Live and Bitwig handle imported MPE files differently from live MPE input; if one of them drops the per-channel bends, the split mode is the fallback.
- **The portable release build** (`npm run release:workstation`) was not run locally; CI builds it.
