# Tracks and the `tracks` project section

Status: implemented on `claude/bold-davinci-scsh6z`. The owner approved the schema extension on 2026-12-07 ("Per-track defaults").

## What a track is

A track groups notes and holds four defaults.

| Default | Meaning while the track is active |
| --- | --- |
| `tuning` | The tonal reference that is drawn and snapped to. The Tuning rail's own tuning is `"tuning"`; when the rail has a scale, the scale is used. |
| `rootHz` | Optional local root frequency in Hz. |
| `rhythm` | The only rhythm lane that time snapping uses. |
| `instrument` | New notes drawn on the track are assigned this sound instrument. |

The active track is a view choice, not saved. Notes on other tracks are drawn faded and cannot be picked on the canvas. Switching rows leaves existing notes intact.

## Project section

```json
"tracks": [
  {"id": "t1", "name": "Track 1", "tuning": "tuning", "rhythm": "main", "instrument": "i1"},
  {"id": "t2", "name": "Bass", "tuning": "edo22", "events": ["e4", "e7"]}
]
```

- The first track holds every note that no other track lists. It never stores `events`. A project from before tracks opens as one track.
- `tuning`, `rhythm` and `instrument` are referenced loosely, as guide styles are: an id that no longer exists is ignored, never an error.
- Event ids that are not in the music are dropped, and an event listed by two tracks stays with the first. The section is therefore always canonical.
- The section is written only when there is more than one track or the single track has a custom name, ID or default, so a project without tracks is byte-identical to before.
- Limits: 64 tracks, names of 1–80 characters, ids of `[A-Za-z0-9_-]` up to 64 characters.

## Editing

- Tap the number in the mixer row to switch tracks. Tap a track title for its tuning, rhythm lane, instrument, name, ordering and removal controls. **+ Track** copies the active track's defaults. **Move selected notes to …** puts the selection on the active track.
- Each change is one undoable edit. A note drawn on a track joins it, and takes its instrument, in the same undo step as the drawing.
- Removing a track moves its notes to the first track.

Code: `apps/workstation/tracks-document.mjs` (validation and changes), `tracks-panel.mjs` (mixer and settings), `pitch-workstation-session.mjs` (`editTracks`, `onNewEvents`). Tests: `tests/tracks-document.test.mjs`, `tests/tracks-browser.mjs`.

## Independent track roots and recordings

An optional numeric `rootHz` (15–16000 Hz) overrides the reference root for a track’s pitch guides and snapping. Clearing it restores the reference root. This setting travels with the track through JSON, undo and recovery. The original tuning, bound identities and existing absolute notes stay unchanged. Switching instruments in Tracks assigns the selected sound to existing notes on that track as well as new ones.

**+ Track** copies the active track’s defaults. **Copy defaults to all** copies tuning, rhythm, instrument and root for subsequent edits without rewriting existing notes. To vary a single part, change its row after copying.

Each recording or audio import creates a separate track. A recording using Locked pitch lanes follows its own track’s tuning and root. Explicit pitch-lock choices still select the named tuning. Muting is session-only. Take audio still requires WAV export. Project JSON stores track settings only.
