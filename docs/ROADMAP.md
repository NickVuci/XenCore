# XenCore roadmap and repository status

Updated 2026-12-05 by [B.04.3](B04_3_REPOSITORY_RECONCILIATION.md). This file is the current status. The original library phase roadmap is kept below as history.

## Milestone status

| Milestone | Scope | Implementation | Automated acceptance | Physical acceptance |
|---|---|---|---|---|
| B.01 | Freeform continuous-pitch workstation, Xen Audio, Xen Transport, Xen Music, precision, selection, layout | On master | Accepted ([9e](B01_9E_ACCEPTANCE.md)) | Open (B.04.2) |
| B.02 | Xen Rhythm: reference grids, tempo maps, concurrent grids, phase, patterns, metronome | On master | Accepted ([B.02.7](B02_7_INTEGRATED_RHYTHM.md)) | Open (B.04.2) |
| B.03 | XenTonal: exact intervals, ED/JI/MOS/scales, temperament mapping, stable roots, symbolic identity, transactions, v5 persistence, IndexedDB recovery | On master | Accepted ([B.03.6g](B03_6G_INTEGRATED_ACCEPTANCE.md)) | Open (B.04.2) |
| B.04.1 | Release consolidation | Closed ([B.04.1](B04_1_RELEASE_CANDIDATE_AUDIT.md)) | Accepted | — |
| B.04.2 | Physical devices, Safari, mobile, listening | Checklist prepared | — | **Not performed** |
| B.04.3 | Repository reconciliation, branch audit, pre-XenSound audit | Merged via #9; 63 branches retired to `history/*` tags | Verified ([B.04.3 §7](B04_3_REPOSITORY_RECONCILIATION.md#7-final-integrated-verification-report)) | — |
| B.04.4 | Pre-release consolidation ([D-022](xensound/DECISIONS.md)): one project format (`xen-workstation-project-v1`), IndexedDB-only recovery, Tonal-only pitch references, collection-only rhythm, one Xen Audio voice API; earlier formats are rejected | Branch `claude/beautiful-edison-8bb6xz` | Unit suite, Chromium browser suite (3 consecutive runs), PCM and portable tests pass locally; Firefox/WebKit run in CI only | — |
| B.05 | XenSound instruments and sound lab (`feature/xen-sound`) | B.05.2 CI verified; B.05.3–B.05.7 implemented in the separate `xensound/` layer and Spectral Studio (lab only); B.05.8 integration **proposal awaiting owner approval**; B.05.9 not started | [PROGRESS](xensound/PROGRESS.md#verification-log) | Owner: approve or amend the [B.05.8 proposal](xensound/B05_8_INTEGRATION_PROPOSAL.md) and D-027/D-033/D-034; listening checks |

No versioned release has been published. The MVP is unversioned on master and deployed through GitHub Pages: the listening lab at the site root and the full workstation under `/workstation/`.

## Outstanding tasks

1. **Next (owner gate):** review the [B.05.8 workstation integration proposal](xensound/B05_8_INTEGRATION_PROPOSAL.md) (§12 decisions Q1–Q10). Workstation integration, any persistence schema and B.05.9 wait for that approval (D-023).
2. **Owner:** B.04.2 physical acceptance: desktop Safari, iPhone, Android, listening, capacity timings. Also smoke-test the live Pages URL.
3. **Owner:** XenSound listening checks (B05_2 §6; B.05.3–B.05.7 presets and studio), and review of decisions D-017–D-019, D-021, D-024–D-034 (D-027 and D-034 are proposals).
4. **Owner (repository):** push the local tags `history/claude/determined-pascal-wtbu09` and `history/feature/xen-sound-b05-2`, and delete the remote branch `claude/determined-pascal-wtbu09`. The session's git proxy refused these operations.

## Post-MVP backlog (not approved scope)

- **P-1** Integrate the unique `phase-8a-temperament` work (catalog, WE/CWE/least-squares tunings, HNF/patent vals/ET joins, monzo/val notation) onto the B.03.2d temperament API.
- **P-2** Phase 8 export (`.scl`, `.kbm`, `.tun`, MTS). The modules are still placeholders.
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
