# XenCore

XenCore owns the mathematics and musical logic shared by [XenStudio](https://github.com/NickVuci/XenStudio) and [XenSound](https://github.com/NickVuci/XenSound). Its runtime modules work without the editor, a DOM or an audio context.

| Repository | Responsibility |
| --- | --- |
| XenCore | Exact ratios, JI, equal divisions, MOS, regular temperaments, musical models, pitch, rhythm and transport |
| [XenSound](https://github.com/NickVuci/XenSound) | Web Audio rendering, voices, instruments, worklets, modulation, mixing and effects |
| [XenStudio](https://github.com/NickVuci/XenStudio) | The former XenRoll piano roll, tuning controls, recording, editing, project files, recovery, MIDI and WAV export |

## Develop the library

With Node.js 22 or later run `npm ci`, `npm run build` and `npm test`. The package root exports the math API. The source-relative [math](packages/xen-math/index.mjs), [music](packages/xen-music/index.mjs), [rhythm](packages/xen-rhythm/index.mjs) and [transport](packages/xen-transport/index.mjs) modules also load directly from a checkout. Run `npm run build:web` after changing the TypeScript implementation and commit the generated browser library.

[Exact tuning and analysis](docs/M01_09_MATHEMATICS.md) · [Architecture](docs/WORKSTATION_ARCHITECTURE.md) · [Development and CI](docs/DEVELOPMENT_AND_CI_POLICY.md) · [Documentation](docs/README.md) · [Roadmap](docs/ROADMAP.md)

## Integration and deployment

For editor development use the [XenStudio checkout](https://github.com/NickVuci/XenStudio#run-locally). For cross-repository tests in XenCore, run `npm ci` then `npm run integrate`. This separate step installs the exact archives in [integration/package-lock.json](integration/package-lock.json) with dependency scripts disabled. It stages source under ignored paths in `apps/workstation` and `packages/xen-audio`. The integration build always uses the local XenCore implementation. Make editor and sound changes upstream. The installer stops if staged files have local edits.

To promote a new build, update the commit URLs in [integration/package.json](integration/package.json), run `npm install --prefix integration --package-lock-only --ignore-scripts` and commit both integration manifests together. Use the same XenSound revision as the selected XenStudio checkout. Run `npm run integrate` again, then `npm run release:workstation` to build the offline editor or `npm run verify -- --unit` for the combined unit suites.

Pages on master continues to serve the [editor](https://nickvuci.github.io/XenCore/workstation/), [browser library](https://nickvuci.github.io/XenCore/lib/xen-tune-core.browser.js) and [listening lab](https://nickvuci.github.io/XenCore/). This keeps lesson embeds, Tonnetz links and origin-bound browser storage working. Export project JSON for durable backups. Physical-device and listening acceptance remain outstanding.
