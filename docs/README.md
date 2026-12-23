# XenCore documentation index

Start here. Documents are grouped by authority. When records conflict, a **current** document overrides a **historical** one. Historical records are kept as evidence and are not rewritten. Some of them link to the old repository name `xen-tun-core`, which GitHub redirects to `NickVuci/XenCore`.

## Current

[XenSound](https://github.com/NickVuci/XenSound) owns the engine and its current documentation. The local XenSound records preserve the original acceptance evidence.

| Topic | Document |
|---|---|
| Repository overview, run instructions | [README](../README.md) |
| Workstation user guide | [apps/workstation/README.md](https://github.com/NickVuci/XenStudio/blob/main/apps/workstation/README.md) (the opening sections describe the current workstation; later dated sections are milestone history) |
| Architecture: package boundaries and dependency direction | [WORKSTATION_ARCHITECTURE.md](WORKSTATION_ARCHITECTURE.md) (current summary first) |
| M.01–M.09 | [Exact tuning, construction persistence and file export](M01_09_MATHEMATICS.md) |
| Mathematical core principles | [ARCHITECTURE.md](ARCHITECTURE.md), [EXACTNESS.md](EXACTNESS.md), [DETERMINISM.md](DETERMINISM.md), [CONTINUOUS_PITCH.md](CONTINUOUS_PITCH.md) |
| Platform master plan (phases, decisions, order across all repos) | [IntroToXen PROJECT_GUIDE.md](https://github.com/NickVuci/IntroToXen/blob/main/PROJECT_GUIDE.md) |
| Roadmap, milestone status, outstanding tasks | [ROADMAP.md](ROADMAP.md) |
| How to work here: scope, imports, tests, shipping | [AGENTS.md](../AGENTS.md), with repository settings in [DEVELOPMENT_AND_CI_POLICY.md](DEVELOPMENT_AND_CI_POLICY.md) |
| Branches and the cleanup procedure | [BRANCHES.md](BRANCHES.md), [BRANCH_MANIFEST.tsv](BRANCH_MANIFEST.tsv) |
| Latest audit and verification | [B04_3_REPOSITORY_RECONCILIATION.md](B04_3_REPOSITORY_RECONCILIATION.md) |
| Open physical acceptance | [B04_2_MANUAL_ACCEPTANCE.md](B04_2_MANUAL_ACCEPTANCE.md) |
| Release audit, known limitations, dependency advisories | [B04_1_RELEASE_CANDIDATE_AUDIT.md](B04_1_RELEASE_CANDIDATE_AUDIT.md) (closure section), with updates in B.04.3 §6 |
| Guide styling and the `guides` project section | [GUIDES_STYLING.md](GUIDES_STYLING.md) |
| Tracks and the `tracks` project section (per-track tuning, rhythm lane and instrument) | [TRACKS.md](TRACKS.md) |
| MIDI export (MPE, split tracks, tuning files) | [B08_1_MIDI_EXPORT.md](B08_1_MIDI_EXPORT.md) |
| XenSound Studio synthesizer and Instrument panel (release candidate; decisions D-037–D-042) | [xensound/XENSOUND_STUDIO_ACCEPTANCE.md](xensound/XENSOUND_STUDIO_ACCEPTANCE.md), [xensound/DECISIONS.md](xensound/DECISIONS.md) |
| Deferred usability ideas | [WORKSTATION_UX_BACKLOG.md](WORKSTATION_UX_BACKLOG.md) |

## Accepted milestone records (historical evidence)

- B.01 workstation: [9a](B01_9A_ACCEPTANCE.md), [9b](B01_9B_ACCEPTANCE.md), [9c–d](B01_9CD_ACCEPTANCE.md), [9e](B01_9E_ACCEPTANCE.md); v0.1.0 [release audit](../apps/workstation/RELEASE_AUDIT.md) and [verification](WORKSTATION_RELEASE_VERIFICATION.md)
- B.02 Xen Rhythm: [roadmap](B02_XEN_RHYTHM_ROADMAP.md); records `B02_1` … `B02_7`
- B.03 XenTonal: [phase proposal](B03_TONAL_PHASE_PROPOSAL.md), [roadmap](B03_XEN_TONAL_ROADMAP.md); records `B03_1` … `B03_6F`; [integrated acceptance B.03.6g](B03_6G_INTEGRATED_ACCEPTANCE.md)
- B.04: [B.04.1](B04_1_RELEASE_CANDIDATE_AUDIT.md), [B.04.2 checklist](B04_2_MANUAL_ACCEPTANCE.md), [B.04.3](B04_3_REPOSITORY_RECONCILIATION.md)

## Library phase plans (historical)

These are the original `xen-tune-core` mathematics plans. They are kept for their design rules. Their phase status is superseded by the roadmap. [plan/PLAN.md](plan/PLAN.md), [plan/phase1.md](plan/phase1.md), [PHASES.md](PHASES.md), [PHASE_2_PLAN.md](PHASE_2_PLAN.md), [PHASE_2_DECISIONS.md](PHASE_2_DECISIONS.md), [PHASE_3_PLAN.md](PHASE_3_PLAN.md).

## Experimental and deferred

- `phase-8a-temperament` branch: catalog, approximate tunings and notation ported in [M.01–M.09](M01_09_MATHEMATICS.md) ([inventory](B04_3_REPOSITORY_RECONCILIATION.md#4-unique-historical-functionality-inventory)).
- XenSound (B.05): `docs/xensound/` on `feature/xen-sound`, until it merges.
