# B.04.2 — Physical device and musical acceptance

Status: PREPARED, not performed. The B.04 MVP merged to master on 2026-12-05 without this sign-off; physical acceptance is an open post-merge owner task. Hosted runs use the master Pages deployment. Final release approval is separate. Record exact candidate commit, artifact hash, device model, OS, browser, viewport/orientation, audio output and origin (hosted or portable). For each row record PASS / FAIL / NOT RUN, observations and evidence. Use actual devices, not browser emulation, for physical sign-off.

## Start with the listening lab

Download the B.04 release evidence artifact from the successful Actions run; it contains `mobile-listener/index.html` and all ten original v5 JSON projects. The hosted listening lab is a read-only test deployment and requires Pages enabled with GitHub Actions. In each browser play, pause, seek, stop and replay; verify sound by listening through speakers and headphones. Download each original project and open it in the full workstation. A local preview restriction is a platform limitation, not a successful application test.

| Project | Expected musical or mathematical behavior | Result / observation |
|---|---|---|
| 01 Freeform | Overlap, smooth non-grid glides, held tails; create/edit a similar phrase | |
| 02 12edo | 240 Hz root; major scale and 0/4/7 triad; exact step snapping, absolute identity | |
| 03 22edo | 54.54545-cent steps; third 7 and fifth 13 steps; compare with 12edo | |
| 04 JI | 240/300/360 Hz triad; 420 Hz seventh; 5/4 and 10/8 aliases | |
| 05 MOS | 5L 2s, 4:1 weights; rotation has steps 4,4,4,1,4,4,1 in 22edo | |
| 06 13edt | 240 to 720 Hz tritave; period is 3:1, not 2:1 | |
| 07 Concurrent | R and S at 240 Hz but independent, T at 200 Hz; aliases remain selectable | |
| 08 Symbolic | Preserve/follow root retune, bind/align, exact inverse transpose, detach and undo; beat/seconds semantics distinct | |
| 09 Rhythm | 2+2+3, phase-shifted 3:4, tempo ramps, click streams; seconds events unchanged when tempo changes | |
| 10 Capacity | 200 events, 2000 knots, 40 anchored events; responsive editing and playback | |

## Physical workstation checklist

- [ ] Desktop Chrome/Firefox and actual macOS Safari where available; iPhone Safari portrait/landscape; Android Chrome if available. Record unavailable platforms.
- [ ] Compose a 30–60 second phrase: notes, contours, overlaps, snap off/on, select, move, resize, numeric edit, pan/zoom and undo/redo. No stuck sound or accidental edits.
- [ ] Verify tonal show vs target, alias inspection, independent roots, explicit reference removal and preserve/follow transactions; cancel and stale preview behavior.
- [ ] Verify variable tempo, concurrent clicks, seek/pause/restart and click-only stop; listen for dropouts and timing.
- [ ] Save via one tap, reopen the original v5 file, verify equal canonical data; reject malformed imports; restore/discard dirty recovery, two-tab conflict, previous generation and storage denial.
- [ ] Background/foreground, orientation changes, interrupted gestures, pinch and low-power mode off/on. Playback and edit integrity preserved.
- [ ] Capacity test: three cold loads, 60 navigation interactions, five drags and five retune previews/commits; record median/p95/max and frame misses. Targets: load ≤2 s; edit/retune p95 ≤50 ms; viewport p95 ≤16.7 ms at 60 Hz. Shared-runner measurements are not hardware certification.
- [ ] Record subjective musical quality, usability defects and their reproduction; attach actual exports/screenshots/recordings.

No physical pass may be inferred from headless playback, native PCM tests or the listening lab alone. Use the detailed protocol in [B.04.1](B04_1_RELEASE_CANDIDATE_AUDIT.md). Do not approve release while demonstrated severe issues remain.
