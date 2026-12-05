# XenCore — xenharmonic workstation MVP

XenCore provides exact and numerical xenharmonic mathematics, musical event models, rhythm, audio and transport, and a browser-based freeform polyphonic workstation. The first MVP (milestones B.01–B.04) merged to `master` on 2026-12-05. B.01–B.03 have integrated acceptance on executable `ff0037e`, and B.04.4 stabilization is active. Physical-device acceptance and a versioned release are outstanding. XenSound B.05.1–B.05.2 is merged, standalone and not wired into the workstation; B.05.3 is suspended pending explicit owner acceptance and authorization; see [branches](docs/BRANCHES.md) and [XenSound](docs/xensound/README.md).

## Run the workstation

Install Node.js 22 and Python 3. From the repository root:

```sh
npm ci
npm run build:web
python apps/workstation/serve.py
```

Open the printed local URL (normally http://127.0.0.1:8000/apps/workstation/). Pushes to `master` also deploy to GitHub Pages: the read-only listening lab at the site root, and the complete workstation under `/workstation/`. On Windows, use `py` if needed. For an offline portable workstation, build with `npm run release:workstation` and open `dist/workstation/index.html` in a browser that supports local HTML execution, or download the workstation artifact from a successful Actions run. The listening lab is read-only; the workstation is required for editing.

## Capabilities

Freeform continuous pitch drawing, polyphony, native note and contour editing, selection, history, transport and numerical precision; concurrent rhythm reference grids, phase and variable tempo; exact equal divisions, just intervals, generator chains, finite references, scales and MOS, shared/independent roots and explicit event-level symbolic interval and qualified degree identity; transactional retuning, group transformations, v5 JSON persistence, legacy import and IndexedDB recovery. No per-knot anchoring, expanded XenSound instruments or new release version is included.

## MVP Acceptance Lab

Build the standalone companion after npm ci and npm run build:web: `node apps/workstation/tests/generate-mvp-projects.mjs`, then `node apps/mvp-acceptance-lab/build.mjs`. Open `dist/mvp-acceptance-lab/index.html`. The lab includes original projects, expected outcomes, 28 manual cases, four integrated composition exercises and exportable reports. Hosted `/acceptance/` and `/xensound/` are staged by Pages once this branch is merged and deployed. No manual result is implied by CI.

## Verification and documentation

- [B.04.4 validation and release gates](docs/B04_4_MVP_VALIDATION.md)
- [Documentation index](docs/README.md): current documents versus historical records
- [Roadmap and repository status](docs/ROADMAP.md)
- [B.04.3 repository audit and verification](docs/B04_3_REPOSITORY_RECONCILIATION.md)
- [Workstation guide](apps/workstation/README.md)
- [Integrated acceptance](docs/B03_6G_INTEGRATED_ACCEPTANCE.md)
- [Release audit and known limitations](docs/B04_1_RELEASE_CANDIDATE_AUDIT.md)
- [Physical and musical test checklist](docs/B04_2_MANUAL_ACCEPTANCE.md)

Run `npm run lint` and `npm run verify -- --unit` for unified unit/build checks. The full browser verification additionally requires separately installed Playwright browsers and `PLAYWRIGHT_MODULE`; see the workstation guide. The historical math playground remains available at `/public/index.html` when serving the repository root.

The shipped browser application has no npm runtime dependencies. Development tooling is subject to a separate advisory audit; use locked installs, do not expose development test servers or run untrusted code, and see the release audit for residual risks. Local recovery is not a backup: export durable JSON files. Physical mobile and Safari acceptance remains outstanding.

## Library scripts

`npm run build`, `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build:web`.

[Continuous pitch foundation](docs/CONTINUOUS_PITCH.md).
