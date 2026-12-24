# XenCore

XenCore owns the mathematics and musical logic behind the Nick Vuci tools, including the project file and every edit to it. It needs no screen and makes no sound. The other three repositories are built on it:

| Repository | Responsibility |
| --- | --- |
| XenCore | Exact ratios, JI, equal divisions, MOS, regular temperaments, pitch, rhythm and transport; the project file, undo, edits, tracks and MIDI export |
| [XenSound](https://github.com/NickVuci/XenSound) | Web Audio rendering, voices, instruments, worklets, modulation, mixing and effects; playing a project and rendering it to WAV |
| [XenRoll](https://github.com/NickVuci/XenRoll) | The piano roll, for any page: notes and curves over time and pitch, guides, tools, selection |
| [XenStudio](https://github.com/NickVuci/XenStudio) | The app around the piano roll: panels, menus, files, recording, lessons |

## Use it in a page

Every version that passes all tests on `master` is published as one ES module. Lessons and applets import it instead of keeping their own maths:

```js
import * as X from 'https://nickvuci.github.io/XenCore/lib/xen-tune-core.browser.js';

const fifth = X.parseFraction('3/2');
X.ratioToCents(X.ratioToApproxNumber(fifth));   // 701.955…
```

[`lib/version.json`](https://nickvuci.github.io/XenCore/lib/version.json) names the commit that is live. For sound, import [XenSound's library](https://github.com/NickVuci/XenSound#readme) from `https://nickvuci.github.io/XenSound/lib/xensound.browser.js`; it takes frequencies in Hz, which `X.pitchToHz` and the ratio functions give you.

## Use it in another repository

Install a [version tag](https://github.com/NickVuci/XenCore/tags) as an ordinary package. Nothing has to be built:

```json
"xencore": "git+https://github.com/NickVuci/XenCore.git#v0.1.1"
```

| Import | What it holds |
| --- | --- |
| [`xencore`](packages/xen-math/index.mjs) | The mathematics, as in the browser library above |
| [`xencore/music`](packages/xen-music/index.mjs) | Notes, pitch curves, pitch identity, and strict reading and writing of them |
| [`xencore/rhythm`](packages/xen-rhythm/index.mjs) | Exact beats, grids and tempo maps |
| [`xencore/transport`](packages/xen-transport/index.mjs) | Playing, seeking and looping through any audio engine |
| [`xencore/project`](packages/xen-project/README.md) | The project file, undo, edits, tracks, tuning and rhythm models, MIDI export |
| [`xencore/samples/…`](packages/xen-project/samples/) | 25 example project files |

## Develop the library

With Node.js 22 or later run `npm ci` and `npm test`. Run `npm run build:web` after changing the TypeScript implementation and commit the generated browser library. How to work here, test and ship: [AGENTS.md](AGENTS.md).

[Exact tuning and analysis](docs/M01_09_MATHEMATICS.md) · [How it is put together](docs/PACKAGES.md) · [The project file](docs/PROJECT_FILE.md) · [Where it stands](docs/ROADMAP.md) · [All documents](docs/README.md)

## Addresses that moved

XenCore used to publish the other two projects as well. Their old addresses forward to where they live now:

| Old address | Now |
| --- | --- |
| `https://nickvuci.github.io/XenCore/workstation/` | [`https://nickvuci.github.io/XenStudio/`](https://nickvuci.github.io/XenStudio/), with the same query and fragment |
| `https://nickvuci.github.io/XenCore/lib/xensound.browser.js` | `https://nickvuci.github.io/XenSound/lib/xensound.browser.js` |

The Listening Lab, once at `https://nickvuci.github.io/XenCore/`, is at [`https://nickvuci.github.io/XenStudio/listening/`](https://nickvuci.github.io/XenStudio/listening/).
