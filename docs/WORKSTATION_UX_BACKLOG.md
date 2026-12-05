# Workstation UX backlog

Purpose: retain unresolved usability ideas without blocking B.02 and later musical work. This is a living candidate list, not a list of verified defects or committed feature requirements.

## Triage policy

- P0: incorrect pitches/timing, data loss/corruption, unsafe or broken core behavior — fix immediately.
- P1: essential workflow unusable or a new musical capability cannot be integrated — address as part of the affected milestone.
- P2: meaningful interaction inefficiency, discoverability or ergonomic issue — review after each musical milestone.
- P3: visual styling, speculative interaction changes and general layout polish — defer to integrated MVP.

## Deferred items

| ID | Priority | Workflow / candidate improvement | Dependency / acceptance |
|---|---|---|---|
| UX-001 | P2 | Evaluate actual composing, editing and navigation efficiency with representative pieces | Practical use of B.02+ features; identify observed friction before changing layout |
| UX-002 | P2 | Reassess pitch/time controls and editable axis organization, especially narrow views and extreme numerical ranges | Review current direct-manipulation layout in real use; preserve precision and keyboard access |
| UX-003 | P2 | Physical mobile and hybrid pointer ergonomics, touch targets, pinch/marquee and additive selection | Physical iOS/Android and mixed mouse/touch testing; emulation already passes |
| UX-004 | P2 | Evaluate compact properties, selection summaries, reference controls and focus mode against expanding musical functions | Scale, harmony, voice and generation integration requirements |
| UX-005 | P2 | Review tooltip density, placement, keyboard discoverability and accessibility | Usability observations and broader input/accessibility testing |
| UX-006 | P2 | Test actual audio-output synchronization and recovery/storage permission behavior across devices | Physical-device and browser testing; CI is not hardware certification |
| UX-007 | P3 | Reconsider global workspace layout, panel docking, control placement, redundant status and whitespace | Integrated MVP with known feature requirements |
| UX-008 | P3 | Establish final visual system, typography, icons, themes and styling consistency | Integrated MVP and usability audit |
| UX-009 | P2 | Update deprecated CI action versions without weakening verification | CI maintenance; current warning is non-blocking |

For new observations add an ID, concrete reproduction or user description, affected workflow, priority, dependency, and measurable acceptance criterion. Do not reopen a dedicated piano-roll polishing phase merely because additional P2/P3 candidates exist. No new musical scope is defined by this backlog.
