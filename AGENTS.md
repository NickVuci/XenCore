# Working on XenCore

For people and coding assistants. If something here stops being true, fix it in the same pull request.

## What this repository owns

The maths and the musical logic: exact ratios, equal divisions, scales, MOS, temperaments, notation and
tuning files (`src/`), and pitch, notes, rhythm, tempo and playback position (`packages/`). If it is true of
the tuning or the music whatever it looks or sounds like, it belongs here.

Elsewhere: sound is in [XenSound](https://github.com/NickVuci/XenSound); the piano roll and the app around it
are in [XenStudio](https://github.com/NickVuci/XenStudio). XenStudio still holds part of the musical model
(the project file, undo, edits, tracks, MIDI export), which moves here next.

## What it may import

Nothing. No npm package at run time, no browser or audio API, and nothing from XenSound, XenRoll or
XenStudio, not even in a test. `architecture.test.ts` enforces this, so a clean checkout is enough to test
everything.

## Rules

- **Exact stays exact, and the same input gives the same output** ([exactness](docs/EXACTNESS.md),
  [determinism](docs/DETERMINISM.md)).
- **Tests are strict.** Don't weaken an assertion or an acceptance criterion to get a change through. Take
  expected values from an independent calculation or a cited source, never from memory.
- **Every export is public.** Lessons load the library live. `packages/xen-math/tests/api-surface.json` lists
  every name; a change to that list is a deliberate API change, and the pull request says so.
- **Changing a saved format needs Nick's explicit approval.**
- After a change in `src/`, run `npm run build:web` and commit `public/xen-tune-core.browser.js` with it.
- Keep published history intact. In the pull request, say which checks ran, and which were skipped or failed.

## Test

```sh
npm ci
npm run lint && npm run typecheck && npm run build
npm test   # about half a minute
```

## Ship

Work on a branch and open a pull request; don't push to `master`. Merge when `XenCore CI gate` is green (about
a minute). Merging publishes the library at `https://nickvuci.github.io/XenCore/lib/`, after the same tests
pass again on `master`, and live lessons use it straight away.

XenSound and XenStudio keep the XenCore commit they are pinned to until their own `package.json` is changed.
