# XenCore roadmap and repository status

Updated 2026-12-12. This file is XenCore's status under the platform [master plan](https://github.com/NickVuci/IntroToXen/blob/main/PROJECT_GUIDE.md), which owns the overall phases, decisions and order. XenCore provides the math and musical logic. [XenStudio](https://github.com/NickVuci/XenStudio) owns the workstation and [XenSound](https://github.com/NickVuci/XenSound) owns the sound engine. The milestones below are the engine track of that plan. The original library phase roadmap is kept at the end as history.

## Milestone status

| Milestone | Scope | Implementation | Automated acceptance | Physical acceptance |
|---|---|---|---|---|
| B.01 | Freeform continuous-pitch workstation, Xen Audio, Xen Transport, Xen Music, precision, selection, layout | On master | Accepted ([9e](B01_9E_ACCEPTANCE.md)) | Open (B.04.2) |
| B.02 | Xen Rhythm: reference grids, tempo maps, concurrent grids, phase, patterns, metronome | On master | Accepted ([B.02.7](B02_7_INTEGRATED_RHYTHM.md)) | Open (B.04.2) |
| B.03 | XenTonal: exact intervals, ED/JI/MOS/scales, temperament mapping, stable roots, symbolic identity, transactions, v5 persistence, IndexedDB recovery | On master | Accepted ([B.03.6g](B03_6G_INTEGRATED_ACCEPTANCE.md)) | Open (B.04.2) |
| B.04.1 | Release consolidation | Closed ([B.04.1](B04_1_RELEASE_CANDIDATE_AUDIT.md)) | Accepted | — |
| B.04.2 | Physical devices, Safari, mobile, listening | Checklist prepared | — | **Not performed** |
| B.04.3 | Repository reconciliation, branch audit, pre-XenSound audit | Merged via #9; 63 branches retired to `history/*` tags | Verified ([B.04.3 §7](B04_3_REPOSITORY_RECONCILIATION.md#7-final-integrated-verification-report)) | — |
| B.04.4 | MVP release consolidation and acceptance protocol | Consolidation on master under D-022. Standalone lab and release protocol in PR #11 against the earlier baseline, reconciled for current master in B.06.1 | Earlier evidence retained; no versioned release published | Owner sign-off open |
| B.05 | XenSound instruments, Spectral Studio and workstation integration | B.05.8–9 integrated on master via [#13](https://github.com/NickVuci/XenCore/pull/13); XenSound Studio and Instrument panel on master | [B.05.9 acceptance suite](xensound/B05_9_ACCEPTANCE.md) | Owner listening and physical-device checks |
| B.06 | Integrated functional, musical and UX evaluation | [Audit, catalogue and testing centre](B06_INTEGRATED_EVALUATION.md) | Guided checkpoint, report, provided browser and existing workstation suites | Physical, musical and subjective testing open |
| B.07 | Xen Rhythm interface: rhythm rail, references, tempo, editing, snapping, lanes ([plan](B07_XEN_RHYTHM_UI_PLAN.md)) | B.07.2–B.07.7 on master via #21, #23, #34; guide styling via #24. B.07.8 (integrated acceptance) not scheduled | Per-step records [B.07.2](B07_2_RHYTHM_RAIL.md)–[B.07.7](B07_7_RHYTHM_LANES.md) | Open |
| B.08.1 | MIDI export: MPE, split tracks, notes with .scl/.kbm/.tun | On master via #31 | [B.08.1](B08_1_MIDI_EXPORT.md) | DAW import in Reaper, Live and Bitwig not yet checked |
| Tracks | Per-track tuning, root, rhythm and instrument; recordings on their own tracks | On master via #38, #41 ([TRACKS](TRACKS.md)) | Focused browser checks | Open |
| XenRoll UX | Piano-roll redesign (bottom toolbar, guide strip, one Draw control, copy and paste, loop), microphone recording (#40), mixer, WAV export, JI lesson sessions, Generalized Tonnetz import ([audit](PIANO_ROLL_MVP_AUDIT.md)) | On master, 11–12 December 2026. Restored to `0387852` at `ab1e2a0`, so the two later redesign commits `d4d788c` and `1ee2d4f` are not in use | Focused Chromium checks at desktop and phone widths | Not performed |

Every change to the library gets a version tag, from `v0.1.0` on. XenStudio has no versions and deploys itself through GitHub Pages: the full workstation at `https://nickvuci.github.io/XenStudio/`, which IntroToXen lessons frame with `?xen-lesson=<id>`, and the listening lab under `listening/`.

## Outstanding tasks

1. **Next (owner):** the hands-on test session in master plan phase 0. It covers B.04.2 physical acceptance (desktop Safari, iPhone, Android, listening, capacity timings), the live Pages URL, XenRoll on a phone, MIDI import in the three DAWs, and the JI lesson and Tonnetz handoffs. Decide afterwards whether to keep any part of `d4d788c` or `1ee2d4f`.
2. **Next:** run the guided Quick smoke suite, then the Listening, Composition and Performance suites in workstation Test Mode. Export session reports and use retest manifests for resolved defects.
3. **Owner:** XenSound listening checks (B05_2 §6; B.05.3–B.05.7 presets and studio), and review of decisions D-017–D-019, D-021, D-024–D-034 (D-027 and D-034 are proposals).
4. **Owner (repository):** push the local tags `history/claude/determined-pascal-wtbu09` and `history/feature/xen-sound-b05-2`; the remote branch is already gone. Delete merged branches still on origin (`claude/midi-export`, `claude/fix-file-recovery-test`, `claude/lane-colours-expression-panel`, `claude/modest-fermat-6u4iux`, `claude/rhythm-select-loads-fields`, `codex/xenroll-track-mixer`, `feature/track-roots`, `feature/xenroll-microphone`, `ci/manual-master-verification`) and review the two unmerged Copilot CI branches from 6 December.

### Work the master plan assigns to XenCore

- **Phase 1:** P-1 in M.01–M.09 below, then agree one project format with IntroToXen. XenCore publishes its browser library itself, at `https://nickvuci.github.io/XenCore/lib/xen-tune-core.browser.js` from 12 December 2026, with `lib/version.json`. XenSound publishes its own at `https://nickvuci.github.io/XenSound/lib/xensound.browser.js` (from XenCore until 23 December). New applets and lessons take their math and sound from these two files. On every input checked (32,972 cases through IntroToXen's `shared/xen/ji.js` and `tuning.js`), the math library gives the same results as IntroToXen's vendored copy, which can now point at it.
- **Phase 3:** a lesson view any lesson can configure (preset scale, hidden panels, completion report); the 15-limit scale builder from IntroToXen's old Studio.
- **Phase 6:** a shared `xen-device` package for the HexBoard; receive results from the Temperament Lab, Counterpoint and Versette.

## Mathematics development

[M.01–M.09](M01_09_MATHEMATICS.md) implements the exact interval, JI, ED, regular temperament and MOS work, construction persistence and XenStudio integration. This includes P-1 (the phase 8 catalog, notation, tuning and algebra port) and P-2 (Scala, KBM, TUN and MTS writers). The Reference Library integration lives in IntroToXen. Independent review and device acceptance remain separate.

## Post-MVP backlog (not approved scope)

- **P-3** Development tooling majors (Vitest 5, esbuild 0.28, ESLint 10, typescript-eslint 8) to clear the 17 dev-only advisories, with full re-verification.
- **P-4** Source hygiene: stale `TODO` headers, empty `…Spec` placeholder exports (public API change, so it needs approval), and moving the audible-range constants below Xen Music.
- **P-5** Per-knot anchoring, and the remaining [UX backlog](WORKSTATION_UX_BACKLOG.md). Each needs separate approval.

---

# Historical: xen-tune-core library roadmap

The phases below were the original mathematics library plan. Phases 0–6 and much of 7–8 were delivered through B.03, with its exact ED, scale, MOS and temperament-mapping work. Their "Current Status" line is out of date and kept only as history.


## Overview
xen-tune-core is a core tuning and interval library for xenharmonic music, including systems that extend beyond conventional 12-tone practice. Its role is to provide a consistent foundation for representing intervals, constructing scales, and analyzing tuning structures across multiple xenharmonic approaches.

The project emphasizes exactness, determinism, and symbolic representation. Exact and approximate work are kept distinct by design, and outputs are intended to be stable and reproducible for the same inputs.

## Design Philosophy
- Exact and approximate representations are treated as separate domains.
- Symbolic structure is preserved before numeric evaluation.
- Deterministic behavior is required so identical inputs yield identical outputs.
- Components are modular so new tuning families and analyses can be added without changing core principles.

## Roadmap by Phase

### Phase 0 — Architecture and Guardrails
This phase establishes the project’s structural rules before expanding mathematical capabilities. It defines boundaries between major concepts so future work remains consistent and maintainable. The intent is to protect exactness and deterministic behavior at the architecture level from the beginning.

This unlocks a stable foundation for all later phases.

### Phase 1 — Exact Rational Substrate and Universal Inputs
This phase introduces the exact rational core and a unified way to accept common interval inputs. It focuses on strict, unambiguous interpretation and canonical forms so equivalent inputs map to the same internal meaning. It also separates exact representations from evaluated approximations.

This unlocks reliable interval handling and consistent input behavior for contributors and users.

### Phase 2 — Prime Basis, Factorization, and JI Limits
This phase adds prime-based structure for just-intonation reasoning and interval classification. It expands how intervals can be described, compared, and grouped under explicit musical constraints. The emphasis remains on exact and canonical results.

This unlocks rigorous just-intonation classification and deterministic interval-set generation.

### Phase 3 — Symbolic Interval Expression Layer
This phase formalizes symbolic interval expressions so interval relationships can be manipulated without immediate numeric evaluation. It introduces stable symbolic identity and comparison behavior. This allows interval structures to remain expressive while preserving determinism.

This unlocks reusable symbolic building blocks for conversion, scales, and temperament work.

### Phase 4 — Interval Conversion and Evaluation
This phase defines explicit pathways from symbolic structures to exact or approximate evaluated forms. It keeps approximation intentional rather than automatic. Evaluation settings are treated as explicit inputs to preserve predictable behavior.

This unlocks safe, transparent conversion and evaluation across exact and approximate workflows.

### Phase 5 — Generators and Scale Construction
This phase introduces scale construction from generators, periods, and interval expressions under consistent ordering rules. It focuses on reproducible construction behavior across equivalent inputs. The goal is a dependable framework for producing structured scale forms.

This unlocks deterministic scale-building workflows.

### Phase 6 — Scale Analysis Frameworks (MOS, MV2, MV3, CS)
This phase adds reusable analysis frameworks for describing scale structure. It is designed to be tuning-family agnostic, so analysis logic can be shared across different systems. Outputs are standardized so results remain comparable and stable.

This unlocks consistent structural analysis of scales without tying analysis to a single tuning approach.

### Phase 7 — Equal Divisions (ED / OD / UD)
This phase introduces multiple equal-division families as first-class domains. It integrates them with existing construction and analysis workflows under shared abstractions. The design keeps each family distinct while enabling common tooling.

This unlocks unified handling and analysis of multiplicative, additive, and additive-reciprocal division systems.

### Phase 8 — Temperament and Export
This phase adds temperament mapping and comma handling while preserving symbolic temperament structure. It then connects those structures to output generation for supported tuning formats. Reproducibility remains a core requirement for generated outputs.

This unlocks end-to-end workflows from symbolic temperament concepts to practical interchange formats.

## Current Status (historical, superseded)
The original line read: "Phases 0 and 1 are complete. Phases 2 through 8 are upcoming." See Milestone status at the top of this file for the current state.

## Looking Ahead
Later phases combine symbolic interval representation, exact classification, explicit evaluation, scale construction, and cross-family analysis into a unified xenharmonic toolkit. Together, these stages build toward deeper scale analysis, broader equal-division support, temperament workflows, and wider exploration of xenharmonic musical structures.
