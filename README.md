# XenCore

XenCore owns the mathematics and musical logic shared by [XenStudio](https://github.com/NickVuci/XenStudio) and [XenSound](https://github.com/NickVuci/XenSound). Its runtime modules work without the editor, a DOM or an audio context.

| Repository | Responsibility |
| --- | --- |
| XenCore | Exact ratios, JI, equal divisions, MOS, regular temperaments, musical models, pitch, rhythm and transport |
| [XenSound](https://github.com/NickVuci/XenSound) | Web Audio rendering, voices, instruments, worklets, modulation, mixing and effects |
| [XenStudio](https://github.com/NickVuci/XenStudio) | The former XenRoll piano roll, tuning controls, recording, editing, project files, recovery, MIDI and WAV export |

## Use it in a page

Every version that passes all tests on `master` is published as one ES module. Lessons and applets import it instead of keeping their own maths:

```js
import * as X from 'https://nickvuci.github.io/XenCore/lib/xen-tune-core.browser.js';

const fifth = X.parseFraction('3/2');
X.ratioToCents(X.ratioToApproxNumber(fifth));   // 701.955…
```

[`lib/version.json`](https://nickvuci.github.io/XenCore/lib/version.json) names the commit that is live. For sound, import [XenSound's library](https://github.com/NickVuci/XenSound#readme) from `https://nickvuci.github.io/XenSound/lib/xensound.browser.js`; it takes frequencies in Hz, which `X.pitchToHz` and the ratio functions give you.

## Develop the library

With Node.js 22 or later run `npm ci`, `npm run build` and `npm test`. The package root exports the math API. The source-relative [math](packages/xen-math/index.mjs), [music](packages/xen-music/index.mjs), [rhythm](packages/xen-rhythm/index.mjs) and [transport](packages/xen-transport/index.mjs) modules also load directly from a checkout. Run `npm run build:web` after changing the TypeScript implementation and commit the generated browser library. How to work here, test and ship: [AGENTS.md](AGENTS.md).

[Exact tuning and analysis](docs/M01_09_MATHEMATICS.md) · [Architecture](docs/WORKSTATION_ARCHITECTURE.md) · [Documentation](docs/README.md) · [Roadmap](docs/ROADMAP.md)

## Addresses that moved

XenCore used to publish the other two projects as well. Their old addresses forward to where they live now:

| Old address | Now |
| --- | --- |
| `https://nickvuci.github.io/XenCore/workstation/` | [`https://nickvuci.github.io/XenStudio/`](https://nickvuci.github.io/XenStudio/), with the same query and fragment |
| `https://nickvuci.github.io/XenCore/lib/xensound.browser.js` | `https://nickvuci.github.io/XenSound/lib/xensound.browser.js` |

The Listening Lab, once at `https://nickvuci.github.io/XenCore/`, is at [`https://nickvuci.github.io/XenStudio/listening/`](https://nickvuci.github.io/XenStudio/listening/).
