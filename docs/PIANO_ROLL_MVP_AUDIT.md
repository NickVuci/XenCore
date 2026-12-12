# Xen Workstation piano roll usability audit

## What changed

| Task | Friction found | Current interaction |
| --- | --- | --- |
| Start writing | Stacked controls used vertical space before the first note. | Start with an empty roll. Scroll one command row with the wheel, arrows or touch. New checks for unsaved work. |
| Navigate | Zoom and tool settings competed for space. | Time controls sit above the roll and pitch controls run down the left. Focus piano roll keeps the canvas, bottom playback and editing controls, and a return button. Escape also returns. |
| Compare tunings | Additional references were easier to style than to edit. | Use Add tuning for equal divisions, JI, MOS or temperament. Click a name to edit its parameters or click it again to collapse. Shared roots and dependent notes use Advanced references for explicit retuning choices. |
| Compare rhythms | Switching grids required opening the full panel. | Add new rhythm creates a signature at the bottom. Select its name to edit the lane and its levels. |
| Draw against guides | Seeing a line and snapping to it were hard to distinguish. | The eye shows markings. The padlock snaps edits. Each works while collapsed. Hiding a locked guide keeps snapping enabled. |
| Reopen a piece | Loaded systems could have visible buttons but no lines. | Load and recovery restore the display of available guides while respecting hidden guides. Pitch snap choices remain session settings. |
| Share a piece | MIDI export alone could not convey the selected instrument sound. | Export audio renders the mix as a 48 kHz, 16-bit stereo WAV. The metronome is excluded. The browser render limit is five minutes and 4,096 notes. |

## Verification

Exercised the packaged workstation in Chromium at desktop and phone widths. Stacked 22edo, just intonation, a 3L 4s MOS, meantone and 7/8, checked save and reload, and inspected rendered WAV data with an instrument assigned. Checked editing, snapping, focus and return, toolbar scrolling, tracks, instrument controls and tempo changes. These checks cover browser behaviour and file output. Physical touch devices and listening quality still need separate evaluation.
