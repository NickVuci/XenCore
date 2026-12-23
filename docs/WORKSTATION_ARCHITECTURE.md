# Xen shared architecture

## Current architecture

| Package | Public entry | Responsibility |
|---|---|---|
| Xen Math | `packages/xen-math/index.mjs` | Re-exports the generated bundle of `src/`: exact rationals, interval values, ED/JI/MOS/scales, tuning references, temperament mapping, continuous pitch |
| Xen Rhythm | `packages/xen-rhythm/index.mjs` | Exact temporal arithmetic, reference grids and collections, phase, patterns, tempo maps, rhythmic editing |
| Xen Music | `packages/xen-music/index.mjs` | Immutable projects, anchored and contour events, pitch identity and dependencies, history, strict JSON, audio event adapter |
| XenSound | `packages/xen-audio/index.mjs` | Hz voices, envelopes, output clock, lifecycle |
| Xen Transport | `packages/xen-transport/index.mjs` | Bounded music and metronome scheduling, seek, transport state, audible position |
| Project | `packages/xen-project/index.mjs` | The single project file codec (`xen-workstation-project-v1`), undo, edit commands, recovery logic, tracks, tuning and rhythm models, MIDI export |
| XenSound, project | `packages/xen-audio/project.mjs` | Playing a project, rendering it to WAV, and the rules for its instruments |
| XenStudio | `apps/workstation/` | UI host: canvas, panels, files, recovery store (IndexedDB), portable build |

XenCore owns Math, Rhythm, Music, Transport and Project, and others import them as `xencore`, `xencore/rhythm`, `xencore/music`, `xencore/transport` and `xencore/project`. Music and the voice shell use the same bounds in `packages/xen-math/frequency.mjs`. Transport takes an injected playback interface, and Project takes a sound engine's rules through `useSoundRules()`.

- [XenSound](https://github.com/NickVuci/XenSound) uses XenCore for spectra, tuning, the frequency contract, and the projects it plays.
- [XenStudio](https://github.com/NickVuci/XenStudio) imports both libraries and connects transport to the audio engine.
- No module or test in XenCore imports an editor or renderer. Tests that need both XenCore and XenSound live in XenSound; tests that need all three live in XenStudio.

The source paths in the table are relative to the owning repository. The checked-in browser bundle is generated from `src/` and guarded by `bundle.sync.test.ts`.

The sections below record each milestone's boundary decisions as history.

## B.01.8d boundary (historical)

| Package | Public entry | Responsibility |
|---|---|---|
| Xen Math | packages/xen-math/index.mjs | Exact interval expressions and numerical pitch conversions; reexports generated core |
| Xen Music | packages/xen-music/index.mjs | Immutable musical projects, edit history, audio event adapter |
| XenSound | packages/xen-audio/index.mjs | Hz voices, envelopes, frequency capabilities, output clock and lifecycle |
| Xen Transport | packages/xen-transport/index.mjs | Bounded scheduling, seeking, transport state and audible position |

Dependency direction: Music model -> Math; Music audio adapter -> Math and Audio frequency predicate; Transport -> Music plus injected Audio; Workstation -> all four. No DOM dependency in shared libraries. The root TypeScript package and public browser bundle are preserved. Packages remain private and source-relative ES modules to support no-build local hosting; no npm publication or monorepo migration. Existing JSON schema is unchanged. Exact symbolic identity metadata is postponed; no project schema extension.

The large-rational evaluator now rounds overflow-prone rational conversions using integer arithmetic rather than overflowing each operand separately. Ordinary finite operands retain legacy rounding. Nonrepresentable positive values still throw. The checked-in bundle is updated and CI tests both checked-in and regenerated versions.

Dependency cleanup: 131 unnecessary top-level runtime declarations removed; esbuild explicitly pinned to the version already present in the lockfile as development tooling. No wholesale version upgrades. Existing transitive development tooling remains. This is not a security audit.

Verification: npm run verify (with installed browser tooling); --unit and --browser split the same procedure for CI. Portable artifact publication requires all tests to pass. Browser engines are Playwright builds, not physical Safari or mobile-device certification. See release audit and workflow results for actual evidence.

## B.02 Xen Rhythm

Pure additive temporal mathematics reuses Xen Math's rational substrate. See [B.02 roadmap](B02_XEN_RHYTHM_ROADMAP.md). No change to seconds-based event, transport or audio interfaces in B.02.1.

B.02.4 introduces Xen Music anchored project and realization interfaces consuming Xen Rhythm tempo maps. The existing v1 seconds model and audio adapter remain the playback boundary. Explicit v2 document migration is separate from the v1 workstation UI. No new scheduling or editing UI in this milestone.

## B.02.5 accepted runtime boundary

Xen Rhythm (temporal arithmetic, reference, tempo-map and editing modules) depends only on Xen Math. Xen Music consumes exact coordinates and tempo maps for mixed-anchor canonical projects and realizes seconds-based playback. Xen Transport consumes realized music and projected metronome guides and schedules both through injected Xen Audio on one clock. Workstation owns optional display/snap/click settings, canonical document history and format adapters. `xen-workstation-v3` stores one reference grid alongside `xen-music-v2` and pitch reference; v1 and v2 remain accepted. The generic recovery wrapper stores encoded document text, and the portable release bundles the same app entry. No grid belongs in an event or in Xen Audio. See [verified baseline and B.02.6 boundary audit](B02_5B_BASELINE_AND_MULTI_GRID_AUDIT.md).

## B.02 accepted runtime boundary (636e41f)
Xen Rhythm now also owns concurrent exact reference collections, rational phase congruences, pattern construction and transformations, and qualified elapsed-time projection. Xen Music owns immutable beat/seconds anchors and prepared native-domain edits; complete curves realize to the existing seconds playback model. Xen Transport owns bounded music plus click scheduling, or explicit finite click-only playback through the same injected audio clock. Xen Audio remains independent of musical grids and tempo. Workstation owns v1–v4 envelope adapters, history/recovery, tempo editor and session-local qualified display/snap/click choices. v4 stores independent grid collections, not click events. No new format at B.02.7. See [final acceptance](B02_7_INTEGRATED_RHYTHM.md). Proposed next tonal work must retain this separation: pitch reference structures are not sounded events, and applying a new reference must not silently retune existing music. Exact symbolic identity and pitch structure semantics need a separate audit before any schema extension.

## B.03.1 audit boundary
See [pitch-domain audit](B03_1_PITCH_DOMAIN_AUDIT.md) for source-backed limits, reproduced scale-classification and symbolic-algebra counterexamples and proposed tonal dependencies. No runtime/schema changes. Preserve existing root-only reference and continuous pitch until tested additive replacements are introduced.
