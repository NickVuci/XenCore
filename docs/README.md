# XenCore documentation

What is true now comes first. The second half is how things were worked out: dated, not kept up to date, and overruled by the first half wherever they differ.

## Now

| Topic | Document |
| --- | --- |
| What XenCore is and how to use it | [README](../README.md) |
| How to work here: scope, imports, tests, shipping | [AGENTS.md](../AGENTS.md) |
| Where it stands: what is done, what is next, known problems | [ROADMAP.md](ROADMAP.md) |
| The five parts and what each may use | [PACKAGES.md](PACKAGES.md) |
| The mathematics: conventions, with examples | [M01_09_MATHEMATICS.md](M01_09_MATHEMATICS.md) |
| Temperaments, their tunings and scales, and notes that keep their place | [TEMPERAMENTS.md](TEMPERAMENTS.md) |
| Its principles | [EXACTNESS.md](EXACTNESS.md), [DETERMINISM.md](DETERMINISM.md), [CONTINUOUS_PITCH.md](CONTINUOUS_PITCH.md), and the layout of `src/` in [ARCHITECTURE.md](ARCHITECTURE.md) |
| The project file, with guides and tracks | [PROJECT_FILE.md](PROJECT_FILE.md) |
| MIDI export | [MIDI_EXPORT.md](MIDI_EXPORT.md) |
| Notes, rhythm, transport, projects: how to use each | The README in [xen-music](../packages/xen-music/README.md), [xen-rhythm](../packages/xen-rhythm/README.md), [xen-transport](../packages/xen-transport/README.md) and [xen-project](../packages/xen-project/README.md) |
| GitHub settings, branches, old records | [DEVELOPMENT_AND_CI_POLICY.md](DEVELOPMENT_AND_CI_POLICY.md) |
| The plan for the whole platform | [IntroToXen's PROJECT_GUIDE.md](https://github.com/NickVuci/IntroToXen/blob/main/PROJECT_GUIDE.md) |

## How it was worked out

- **Rhythm (B.02):** [roadmap](B02_XEN_RHYTHM_ROADMAP.md), then the files that begin `B02_`.
- **Pitch and the file format (B.03):** [first proposal](B03_TONAL_PHASE_PROPOSAL.md), [roadmap](B03_XEN_TONAL_ROADMAP.md), then the files that begin `B03_`.
- **The first maths library, called xen-tune-core:** [PLAN.md](plan/PLAN.md), [phase1.md](plan/phase1.md), [PHASES.md](PHASES.md), [PHASE_2_PLAN.md](PHASE_2_PLAN.md), [PHASE_2_DECISIONS.md](PHASE_2_DECISIONS.md), [PHASE_3_PLAN.md](PHASE_3_PLAN.md). The design rules in them still hold. The phases don't.

These were written when XenStudio and XenSound were also in this repository. The logic they describe in `apps/workstation/` is now in `packages/xen-project/`, and the rest of that folder is [XenStudio](https://github.com/NickVuci/XenStudio). Records about the Studio and the sound engine themselves are [in version v0.1.1](https://github.com/NickVuci/XenCore/tree/v0.1.1/docs).
