# Xen Workstation — B.01.5

Minimal browser editor using the existing Xen Math, Xen Music and Xen Audio
packages. No build step or new runtime dependencies.

## Run

From the repository root:

```sh
python -m http.server 8000
```

Open http://localhost:8000/apps/workstation/ in a browser. Serve the entire
repository, not only the app directory, so shared ES modules are accessible.

## Controls

- **Note:** drag horizontally at an arbitrary pitch, in either time direction.
  A tap creates a 25 ms note. Note pitch is taken at initial contact.
- **Curve:** draw left to right, moving freely vertically. One continuous voice
  follows the pitch points. Backward-time pointer samples are ignored because
  one voice cannot have multiple simultaneous pitches; overlap separate events
  for polyphony. Points are not quantized; the model limits points per event.
- **Select:** tap/click an event, drag to move it in time and pitch. Drag its
  right-end handle to stretch/compress the complete contour. Delete via button
  or Delete/Backspace when focus is on the canvas. Escape cancels a gesture.
- **Audition:** hear the pitch while drawing and moving; can be turned off.
  Pointer cancellation, lost capture and window blur release audition.
- **Play / Pause / Stop:** play from current position, pause at current position,
  or reset to zero. Seek with the time ruler or position slider. Seeking during
  playback cancels and reschedules remaining audio. Editing pauses playback.
- **Navigation:** time and pitch arrows pan; +/- zoom independently. Fit view
  shows the composition. Wheel scrolls pitch, Shift-wheel scrolls time,
  Ctrl/Meta-wheel zooms time. Touch uses the same pointer handlers and toolbar.
- **Save / Load:** download or open the existing xen-music-v1 JSON format.
  Invalid imports leave current project intact. This is explicit file persistence,
  not automatic browser storage. The view is not part of the project schema.

## Architecture

SVG pitch-time viewport, absolute logarithmic cents (Hz labels), continuous
seconds. The existing math library handles pitch conversions, Xen Music handles
event edits and serialization, and its adapter supplies Xen Audio's scheduled
voices. The app owns only view, gestures, selection and a minimal audio-clock
transport. It schedules one remaining project pass; no looping or lookahead.
There is no MIDI, scale, root, period, snap or rhythmic quantization.

The view follows the donor's audible range 15–16000 Hz; imported projects outside
that range are rejected explicitly for this editor (the mathematical data model
itself can store them). The audio engine also checks device Nyquist limits.
Minimum UI event duration is 25 ms, not a rhythmic grid. Full data validation is
performed on edits; very large projects may require future performance work.
Single-pointer drawing is supported; multitouch gestures are not implemented.

## Tests

The GitHub Actions workstation workflow runs the browser interaction suite in
Chromium using Playwright, plus the model and audio regression suites. Tests
cover mouse and touch drawing, audition, editing, viewport navigation, file
round trips, malformed imports, scheduled playback and seek/cancel behavior.
Audio calls are instrumented in the browser tests while using actual Web Audio.
Rendered PCM accuracy is independently covered by the existing Xen Music and
Xen Audio tests. Physical iOS/Android devices and real hardware latency are
not verified by desktop Chromium touch emulation.

Run locally from repository root with Playwright installed separately:

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs node apps/workstation/tests/browser.mjs
```

No deployment or integration with other applications is part of B.01.5.
Root and period guides/locking belong to B.01.6.
