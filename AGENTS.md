# Working on XenCore

For people and coding assistants. If something here stops being true, fix it in the same pull request.

## What this repository owns

The maths and the musical logic: exact ratios, equal divisions, scales, MOS, temperaments, notation and
tuning files (`src/`); pitch, notes, rhythm, tempo and playback position; and the project file with its undo,
edits, tracks and MIDI export (`packages/`). If it is true of the tuning or the music whatever it looks or
sounds like, it belongs here.

Elsewhere: sound is in [XenSound](https://github.com/NickVuci/XenSound), the piano roll is in
[XenRoll](https://github.com/NickVuci/XenRoll), and the app around it is in
[XenStudio](https://github.com/NickVuci/XenStudio). How a guide is drawn belongs to the roll, and what a panel
says and how big it is to the app, not here.

## What it may import

Nothing. No npm package at run time, no browser or audio API, and nothing from XenSound, XenRoll or
XenStudio, not even in a test. `architecture.test.ts` enforces this, so a clean checkout is enough to test
everything. What only a sound engine can judge in a project reaches XenCore through `useSoundRules()`.

Others import XenCore as an ordinary package: `xencore`, `xencore/music`, `xencore/rhythm`,
`xencore/transport`, `xencore/project` and `xencore/samples/*`. It installs from Git with nothing to build, so
every file those names lead to is committed.

## Rules

- **Exact stays exact, and the same input gives the same output** ([exactness](docs/EXACTNESS.md),
  [determinism](docs/DETERMINISM.md)).
- **Tests are strict.** Don't weaken an assertion or an acceptance criterion to get a change through. Take
  expected values from an independent calculation or a cited source, never from memory.
- **Every export of those entry points is public.** Lessons load the library live.
  `packages/xen-math/tests/api-surface.json` lists every name; a change to that list is a deliberate API change,
  and the pull request says so.
- **Changing a saved format needs Nick's explicit approval.** The 25 projects in
  `packages/xen-project/samples/` must save back byte for byte. Never regenerate one to make a test pass.
- After a change in `src/`, run `npm run build:web` and commit `public/xen-tune-core.browser.js` with it.
- Keep published history intact. In the pull request, say which checks ran, and which were skipped or failed.
- **`docs/` says what is true now.** Update the page that covers your change. What you did and how you tested it
  goes in the pull request, not in a new file.

## Test

```sh
npm ci
npm run lint && npm run typecheck
npm test                 # about 40 seconds
npm run test:endurance   # about 30 seconds more; also runs every night
```

## Ship

Work on a branch and open a pull request; don't push to `master`. Merge when `XenCore CI gate` is green (about
a minute). Merging publishes the library at `https://nickvuci.github.io/XenCore/lib/`, after the same tests
pass again on `master`, and live lessons use it straight away.

If the library changed, the merge also gets a version tag: `v0.1.0`, then `v0.1.1` and so on by itself. When a
change breaks its users (a public name removed or renamed, or different behaviour), raise the second number of
`version` in `package.json` in the same pull request, and the next tag is `v0.2.0`.

XenSound, XenRoll and XenStudio keep the tag they are pinned to until their own `package.json` is changed.
