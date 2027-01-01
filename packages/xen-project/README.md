# The project

The file a piece of music is saved in, and everything that opens, edits, undoes and exports it. No screen and no sound: the piano roll, the Studio and XenSound are built on it.

```js
import * as math from 'xencore';
import * as music from 'xencore/music';
import {createPitchDocument, createPitchWorkstationSession, encodePitchDocument} from 'xencore/project';

const note = music.createSecondsEvent({id: 'a', start: 0, duration: 1, amplitude: 0.1,
  pitchCurve: [{offsetSeconds: 0, pitch: math.hzToPitch(440)}]});
const session = createPitchWorkstationSession(createPitchDocument({
  project: music.createPitchContourProject({events: [note]})}));

const plan = session.prepare({kind: 'move', ids: ['a'], deltaCents: 700});  // checked, nothing changed yet
session.commit(plan, 'Move');                                               // one step to undo
session.undo();
const text = encodePitchDocument(session.snapshot().value);                 // the project file
```

[`index.mjs`](index.mjs) lists every public name, by subject.

- **Documents** are checked and frozen. `decodePitchDocument` rejects a file it doesn't fully understand and never repairs one, and a file that opens is written back byte for byte. [`samples/`](samples/) holds 25 real projects that the tests hold to that; other packages can load them as `xencore/samples/<name>.json`.
- **Sessions** hold one document and its history. An edit is a plain command: `draw`, `insert`, `chord`, `delete`, `paste`, `duplicate`, `move`, `resize`, `set-event`, `gain`, `bind`, `reassign`, `place`, `detach`, `transpose`, `convert-degrees`, `quantize-pitch`, `retune-knots`, `move-rhythm`, `convert-time`, `tempo` or `rhythm`. `prepare` checks it against the current document, and `commit` applies it as one undo step or refuses it because something else changed first. `subscribe` tells any number of views about every change, whoever made it. Tonal references, tracks, guides and sound have their own edits.
- **Planning functions** (`planRail`, `planLane`, `planTempoMap` and the rest) turn what someone typed or dragged into such a command, or explain why they can't.
- **Choices to show** (`horogram`, `ratioLattice`, `chainCents`, `generatorNear`, `RATIO_SETS`) are what a panel draws when someone picks a tuning: MOS rings, just ratios on Wilson's lattice in Kraig Grady's coordinates, and chains of generators.
- **The HexBoard** (`hexTuning`, `hexLayouts`, `createHexBoard`, `hexFingering`) is a tuning laid out on its 133 keys: which step each one plays, the layouts to choose from, and which key to use for a pitch that several play. The keys follow each voice along the rows, with the lower voices for the left hand and the upper ones for the right, and `easiestHexShift` finds the octave of the board in which a piece is easiest. `hexLayoutFor` and `withHexLayout` read and change the layout that a song keeps. A chain of generators can also be laid out by its generators: Miracle begins with the hexagonal grid of [Erv Wilson's sheets of June 2001](https://www.anaphoria.com/SecorPartchmapping.pdf), turned so that a HexBoard has all of Blackjack. Blackjack that is chosen as a scale of 72edo is the same chain, and has the same layouts and chords.
- **HexBoard scale layouts** use `hexScaleOptions(tuning)` for the generator, available sizes and initial mode, base and position. `createHexLayout(tuning, config)` returns the same playable keys, note groups and pitch lookup as a quick board, along with the target, subset, wrapping and conflicts. `style: 'current'` takes the original layout in `current`. Generated styles (`compressed`, `bosanquet`, `wilson`, `compact`, `period`, `manual`) take the root pitch, target and base sizes, zero-based mode and offset. Two musical axes count periods and generators. A physical copy moves by integer columns to the right and rows down-right. Scale order keeps registers continuous where possible. Manual shifts move each copy by signed periods. `flipHexPlacement` reflects manual shifts, `fitHexRegister` fits the register and `fitHexLayout` can also move the tonic button to reach more pitches, and `hexBoardMap` produces the cents table and explicit signed steps for a HexBoard v2 file. It rejects conflicting copies. These maps are independent of the quick layouts in a song.
- **Every chord of a temperament** (`chordCatalogue`, `chordRoots`, `chordAt`, `chordsWith`, `groupChords`): so far the 1,250 of Miracle whose notes are all in the 15-odd limit without 13 with each other, sorted as in Nick's Miracle chord catalog. They say what a chord is, where it fits in Blackjack or another scale, and which chords some notes belong to.
- **Playing a chord** (`hexChordShapes`, `createHandRater`, `rateBothHands`): its shapes on a board, and how hard each is for the left hand, the right one or both, with a finger for every key. The hand is the Temperament Explorer's model, an estimate that hasn't been tested on an instrument.
- **Practising a piece** (`createPractice`, `practiceTake`, `practiceBeats`): what to play next, what each press was worth and how it went, step by step without a clock or in time; the piece or a part of it at another speed; and the beats to count in with. The rules come from the Temperament Explorer's Compose Play.
- **Recovery** keeps working copies in a store the app supplies, such as IndexedDB.

## Sound

A project can say which instrument each note plays, with its expression, mix and samples. XenCore owns the shape of that section, its references and its edits. What a valid instrument is, only a sound engine knows, so the engine registers its rules with `useSoundRules()`; importing `@nickvuci/xensound/project` does that for XenSound. Without an engine those parts are kept exactly as they are in the file, so a page with no sound can still open, edit and save every project. One edit is refused then: moving the start of a note that has sound automation.

A page must load one copy of XenCore. Documents are recognised by identity and the sound rules are registered in the module, so a second copy knows neither.

## Tests

`npm test` at the root runs them. `npm run test:endurance` adds thousands of random edits checked against an independent model, and the largest files the format allows. It takes about half a minute and runs every night.
