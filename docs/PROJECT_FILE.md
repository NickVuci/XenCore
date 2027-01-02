# The project file

A piece of music is saved as one JSON file. XenStudio opens and saves it, XenRoll edits what is in it and XenSound plays it. XenCore says what a valid file is: `decodePitchDocument` opens one and `encodePitchDocument` writes one, both from [`xencore/project`](../packages/xen-project/README.md). There are 25 examples in [`packages/xen-project/samples/`](../packages/xen-project/samples/).

This is a whole file with one tuning, a grid and two notes. The second note is bound to the tuning's third and slides up to it:

```json
{
  "format": "xen-workstation-project-v1",
  "pitchContext": {
    "format": "xen-pitch-context-v1",
    "roots": [{"id": "R", "hz": 240}],
    "references": [{"id": "ji", "rootId": "R", "source": {
      "kind": "tuning", "tuningId": "ji", "period": "2:1/1", "origin": "", "members": [
        {"id": "unison", "interval": ""},
        {"id": "third", "interval": "2:-2/1;5:1/1", "label": "5/4"}]}}]
  },
  "music": {
    "format": "xen-music-contour-v1",
    "tempoMap": {"format": "xen-tempo-map-v1", "startSeconds": "0/1", "points": [
      {"beat": "0/1", "bpm": "120/1", "interpolation": "step"}]},
    "events": [
      {"id": "a", "time": {"kind": "seconds", "start": 0, "duration": 1}, "amplitude": 0.12,
        "pitch": {"kind": "absolute", "knots": [{"offsetSeconds": 0, "pitch": 9488.25}]}},
      {"id": "b", "time": {"kind": "beats", "startBeat": "2/1", "durationBeats": "3/2"}, "amplitude": 0.12,
        "pitch": {"kind": "anchored", "anchor": {"kind": "degree", "referenceId": "ji", "memberId": "third", "periodIndex": "0"},
          "knotIndex": 1, "displacementCents": 0, "knots": [
            {"offsetBeats": "0/1", "cents": -100},
            {"offsetBeats": "1/2", "cents": 0}]}}]
  },
  "rhythm": {"format": "xen-rhythm-collection-v1", "grids": [{"id": "main", "grid": {
    "format": "xen-rhythm-reference-v1", "period": "4/1", "origin": "0/1", "levels": [
      {"id": "pulse", "role": "pulse", "parentId": null, "steps": ["1/1", "1/1", "1/1", "1/1"], "accents": null}]}}]}
}
```

| Part | What it holds | At most |
| --- | --- | --- |
| `pitchContext` | The tunings and scales, or `null`. Each belongs to a root in Hz, which several can share. Intervals are exact, as powers of primes: `2:-2/1;5:1/1` is 5/4 and `2:7/22` is 7\22. If the file also records how a tuning was made (equal division, generator chain, MOS), its format is `xen-pitch-context-v2` | 64 roots, 32 tunings and scales, 512 members in each |
| `music` | The tempo map, or `null`, and the notes | 16,384 notes, 250,000 curve points, 4,096 tempo points |
| `rhythm` | The grids, in exact fractions of a beat, or `null`. They need a tempo map | 32 grids, 32 levels in each |
| `sound` | Optional. The instrument each note plays, expression, routing, the mix, and a record of each sample | 4,096 instruments |
| `guides` | Optional. How guide lines are shown | 256 styles of each kind |
| `tracks` | Optional. Notes in groups with defaults for new ones | 64 tracks |
| `hexboard` | Optional. The layout chosen for each tuning on a HexBoard | 256 layouts |
| `song` | Optional. The title, and the tuning and rhythm that tracks go by without their own | A title of 120 characters |

A note's time is in seconds, or in exact beats that follow the tempo map. Its pitch is `absolute`, in cents above 1 Hz (440 Hz is 10537.63), or `anchored` to a degree of a tuning or to an interval above a root, with the curve in cents around that pitch. Between two points a curve is a straight line in cents.

## `sound`

XenCore checks the shape of this part and that every name in it leads somewhere. What makes an instrument, an automation lane or a mix valid is XenSound's to say. Without a sound engine those parts are kept exactly as they are in the file, so a page with no sound can still open, edit and save every project. An instrument that the engine doesn't have is also kept.

## `guides`

```json
"guides": {
  "grid": true,
  "rhythm": {"main": {"color": "#c0392b", "opacity": 0.5, "line": "dotted", "levels": {"pulse": {"snap": false}}}},
  "tonal": {"edo19": {"line": "dashed"}, "tuning": {"hidden": true}}
}
```

- `grid` turns on the plain seconds and Hz lines.
- A style can have a `color`, an `opacity` from 0.05 to 1, a `line` (`solid`, `dashed` or `dotted`) and `hidden`, which is only ever `true`.
- `levels`, for grids only, records which levels are shown, snapped to and clicked by the metronome, where that differs from the defaults: every level shown and snapped to, and the cycle and pulse levels clicked.
- A style for a grid or tuning that no longer exists does no harm. The next change to the guides removes it.

## `tracks`

```json
"tracks": [
  {"id": "t1", "name": "Track 1", "tuning": "tuning", "rhythm": "main", "instrument": "i1"},
  {"id": "t2", "name": "Bass", "rootHz": 55, "tuning": "edo22", "events": ["e4", "e7"]}
]
```

- While you work on a track, its `tuning` is the one drawn and snapped to, its `rhythm` is the grid that time snaps to, and new notes get its `instrument`. `rootHz` (15–16000) moves the guides and the snapping to another root for this track only. By themselves they change no note that is already there.
- The first track holds every note that no other track lists, so it never has `events` itself. A project from before tracks is simply one track.
- A default that names something that no longer exists is ignored. A note listed twice stays with the first track that lists it.
- Which track is active, what is muted and the track levels are not saved.

## `hexboard`

```json
"hexboard": {"layouts": {"tuning": {"steps": 31, "right": -5, "upRight": 3, "shift": -1}}}
```

- A layout says which step of its tuning each key plays: `right` is how many steps higher the next key in a row is, `upRight` the one up and to the right, and `shift` is the step that the middle key plays, counted from the root.
- With a `chain`, as in `{"steps": 21, "right": -11, "upRight": -10, "shift": 0, "chain": 1}`, `right` and `upRight` count generators along the chain that the tuning is, in the nearest octave, instead of steps. Past the end of the chain it begins again, `chain` octaves higher. Only a tuning made from a generator can have such a layout.
- `steps` is how many steps a period of the tuning had when the layout was chosen. While the tuning has another number, the layout waits.
- It changes no note. A song has this part only once someone has chosen a layout in it.
- A layout for a tuning that no longer exists does no harm. The next change to the layouts removes it.

## `song`

```json
"song": {"title": "Nocturne", "tuning": "tuning", "rhythm": "main"}
```

- A track without a `tuning` or `rhythm` of its own goes by these. One that has its own doesn't. Without either, a track goes by whatever is shown and locked.
- The default instrument isn't here but in `sound`, as `defaultInstrument`.
- An id that no longer exists is ignored. By themselves these change no note that is already there.

## Rules

- **A file opens whole or not at all.** Unknown fields, duplicate keys, other versions and files over 32 MiB are refused with the place and the reason. Nothing is ever repaired or guessed.
- **What XenCore wrote, it writes again byte for byte.** The 25 samples test this.
- **An optional part is written only when it holds something**, so adding one never changes the projects that don't use it. A build from before that part existed refuses a file that has it.
- **Changing the format needs Nick's explicit approval.** So does regenerating a sample.
