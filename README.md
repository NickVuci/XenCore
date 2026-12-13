# XenCore — xenharmonic workstation MVP

XenCore provides exact and numerical xenharmonic mathematics, musical event models, rhythm, audio and transport, and a browser-based freeform polyphonic workstation. The first MVP (milestones B.01–B.04) merged to `master` on 2026-12-05. B.01–B.03 have integrated acceptance on executable `ff0037e`, and B.04 release consolidation is closed. Physical-device acceptance (B.04.2) is still open, and this is not a versioned release. XenSound (B.05), the instrument engine in `packages/xen-audio`, is integrated into the workstation; see [XenSound](docs/xensound/README.md). Later work (rhythm interface, tracks, MIDI export and the XenRoll piano roll) is listed in the [roadmap](docs/ROADMAP.md). XenCore is the foundation and Studio of the Nick Vuci xenharmonic platform; the platform's [master plan](https://github.com/NickVuci/IntroToXen/blob/main/PROJECT_GUIDE.md) sets the overall direction.

See [M.01–M.09](docs/M01_09_MATHEMATICS.md) for exact interval notation, JI collections, equal divisions, MOS and temperament analysis, project compatibility, and Scala, KBM, TUN and MIDI tuning downloads in XenRoll.

## Run the workstation

Install Node.js 22 and Python 3. From the repository root:

```sh
npm ci
npm run build:web
python apps/workstation/serve.py
```

Open the printed local URL (normally http://127.0.0.1:8000/apps/workstation/). Pushes to `master` also deploy to GitHub Pages: the read-only listening lab at the site root, the complete workstation under `/workstation/`, and the library bundle as an ES module at `/lib/xen-tune-core.browser.js` (https://nickvuci.github.io/XenCore/lib/xen-tune-core.browser.js) for other sites to import. On Windows, use `py` if needed. For an offline portable workstation, build with `npm run release:workstation` and open `dist/workstation/index.html` in a browser that supports local HTML execution, or download the workstation artifact from a successful Actions run. The listening lab is read-only; the workstation is required for editing.

## Capabilities

Freeform continuous pitch drawing, polyphony, native note and contour editing, selection, history, transport and numerical precision; concurrent rhythm reference grids, phase and variable tempo; exact equal divisions, just intervals, generator chains, finite references, scales and MOS, shared/independent roots and explicit event-level symbolic interval and qualified degree identity; transactional retuning, group transformations, one JSON project format (`xen-workstation-project-v1`) and IndexedDB recovery. Until the first versioned release there are no legacy formats or import converters ([D-022](docs/xensound/DECISIONS.md)). No per-knot anchoring, expanded XenSound instruments or new release version is included.

## Verification and documentation

- [Development and CI policy](docs/DEVELOPMENT_AND_CI_POLICY.md)
- [Documentation index](docs/README.md): current documents versus historical records
- [Roadmap and repository status](docs/ROADMAP.md)
- [B.04.3 repository audit and verification](docs/B04_3_REPOSITORY_RECONCILIATION.md)
- [Workstation guide](apps/workstation/README.md)
- [Integrated acceptance](docs/B03_6G_INTEGRATED_ACCEPTANCE.md)
- [Release audit and known limitations](docs/B04_1_RELEASE_CANDIDATE_AUDIT.md)
- [Physical and musical test checklist](docs/B04_2_MANUAL_ACCEPTANCE.md)

Choose development checks by change level using the policy above. Use `npm run verify -- --unit` for comprehensive local unit and build checks. The browser stage requires Playwright and `PLAYWRIGHT_MODULE`. The historical math playground remains available at `/public/index.html` when serving the repository root.

The shipped browser application has no npm runtime dependencies. Development tooling is subject to a separate advisory audit; use locked installs, do not expose development test servers or run untrusted code, and see the release audit for residual risks. Local recovery is not a backup: export durable JSON files. Physical mobile and Safari acceptance remains outstanding.

## Library scripts

`npm run build`, `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build:web`.

[Continuous pitch foundation](docs/CONTINUOUS_PITCH.md).
