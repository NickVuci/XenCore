// The project: XenCore's public entry point for the project file, its undo history and every edit. Only the
// names listed here are public; the modules and anything else they export may change without notice.

// The project file. A document is a checked, frozen value; only encode writes it.
export {PROJECT_FILE_FORMAT, createPitchDocument, assertPitchDocument, decodePitchDocument, encodePitchDocument,
  projectEventIds} from './pitch-document.mjs';
export {MIN_PITCH, MAX_PITCH} from './pitch-range.mjs';

// One open project with its undo history. The workstation session adds every edit command and playback guides.
export {createPitchDocumentSession} from './pitch-document-session.mjs';
export {createPitchWorkstationSession} from './pitch-workstation-session.mjs';
export {nativeEventId, prepareNativeEdit} from './native-canvas-edit.mjs';

// Recovery copies, in a store that the app supplies.
export {createTransactionalRecovery} from './transactional-recovery.mjs';
export {queuePitchRecovery, restorePitchRecovery} from './pitch-recovery-session.mjs';

// Tracks, and the choices a project saves about its guides.
export {TRACK_LIMITS, readTracks, trackOf, trackRootHz, eventsOf, withTrackChange, withNewEvents} from './tracks-document.mjs';
export {readGuides, withGuideChange, tonalStyleKey, tonalStyleKeys} from './guides-document.mjs';

// The sound section. A sound engine registers its rules with useSoundRules().
export {useSoundRules, hasSoundRules, SOUND_VERSION, emptySound, instrumentFor, addInstrument, assignInstrument,
  setDefaultInstrument, makeUnique, removeUnusedInstruments, setExpression, setMix, setRouting,
  addAssetManifest} from './sound-document.mjs';

// Tonal references, and pitches that belong to them.
export {parseTonalInterval, describeTonalReference, trackCollection, proposeTonalContext, newReferenceVisibility,
  exactIntervalLabel} from './tonal-reference.mjs';
export {parseIdentityTarget, nativeIdentityInfo, affectedDependencies, dependencyOptions,
  describeEventPreview} from './event-identity.mjs';
export {transformationCommand, transformationReport} from './pitch-transform.mjs';

// One tuning with an optional scale: presets, reading it back, and the edits that set it.
export {RAIL_TUNING, RAIL_SCALE, MAX_RAIL_NOTES, PERIOD_PRESETS, EDO_CHIPS, JI_PRESETS, TEMPERAMENT_PRESETS,
  presetMappingKey, namedScale, NAMED_SCALES_12, NOTE_NAMES, centsOf, noteToHz, nearestNote, noteLabel, periodName, periodText,
  ratioText, parseIntervalText, intervalSpecText, parsePeriod, describeTuning, mosOptions, mosModes, scaleIndices,
  scaleLabel, readRail, tuningSpec, planRail, railSelection, memberLabel, memberName, anchorName, guideLabelFor, octavePeriods,
  nameRailMembers, planExtraTuning} from './tuning-rail-model.mjs';

// Metre presets, a constant tempo, and exact numbers as text.
export {METRES, SUBDIVISIONS, presetGrid, readMain, exactNumberText, formatExact, isConstantMap, planTempo, planMetre,
  metreLabel, feltPulse} from './rhythm-rail-model.mjs';

// Rhythmic lanes and the reference grids beneath them.
export {asReferenceCollection} from './rhythm-document.mjs';
export {METRE_BOTTOMS, MAX_METRE_TOP, SUBDIVISION_CHOICES, LEVEL_NAMES, groupingChoices, parsePulseGroups, readLane,
  subdivisionLabel, subdivisionChoiceId, signatureLabel, planLane, planLaneOffset, planLaneNudge, laneDragStep,
  planAccentCycle, accentLevel, planAddLane, withDefaultTempo, planAddPulses, planRenameLane, planRemoveLane,
  laneSelections, laneChoice, laneState, laneChoiceChange, laneChoiceLabel, applyLaneChoice} from './rhythm-lanes-model.mjs';
export {RATIO_SETS, ratioLattice, toggleRatio, chainCents, generatorNear, horogram, temperamentSizes} from './tuning-choices-model.mjs';

export {temperamentFromCommas, temperamentFromEqual} from './temperament-key.mjs';
// A temperament, its tunings and its scales as separate choices, and notes that keep their place when the tuning changes.
export {TEMPERAMENTS, findTemperament, temperamentTunings, ownTuning, identifyTuning, tuningErrors, scaleBelow, scaleCounts,
  usualCount, temperamentValues, sameTemperament, placeNotes, placeCommand} from './temperament-model.mjs';

// A progression that goes round a comma: it drifts in just intonation and closes in a temperament without the comma.
export {commaPump, pumpNotes} from './comma-pump-model.mjs';

// Chords by name or by interval, in the tuning at hand. The `chord` command puts one in a project.
export {CHORD_KINDS, CHORD_INTERVALS, chordCents, chordPitches, nameChord, toggleChordNote, chordIntervals, stepsOver,
  chordOf} from './chord-entry-model.mjs';
// Every chord of a temperament, sorted, and where each one is in a scale of it.
export {chordCatalogue, chordHarmonics, octaveNotes, chordRoots, chordPlaces, chordAt, chordsWith, placeRatio, groupChords} from './chord-catalogue-model.mjs';
// The HexBoard: its keys, a tuning laid out on them, which key to use for each pitch of a piece, and the shapes of a chord.
export {HEX_KEYS, hexTuning, hexLayouts, sameHexLayout, hexNeighbours, createHexBoard, bestHexShift,
  hexChordShapes} from './hexboard-model.mjs';
export {createHexLayout, fitHexLayout, fitHexRegister, flipHexPlacement, hexBoardMap, hexScaleOptions} from './hexboard-scales.mjs';
export {hexFingering, easiestHexShift} from './hex-fingering.mjs';
// Practising a piece: what to play next, what a press is worth, and how it went.
export {PRACTICE_WINDOWS, createPractice, practiceGrade, practiceTake, practiceBeats} from './practice-model.mjs';
// How hard a shape is for a hand.
export {FINGER_NAMES, createHandRater, rateBothHands} from './hand-model.mjs';
// The layouts that a song keeps for its tunings.
export {SONG_LIMITS, validateSong, withSongChange, trackSettings} from './song-document.mjs';
export {HEX_LAYOUT_LIMITS, validateHexboard, hexLayoutFor, withHexLayout} from './hexboard-document.mjs';
export {laneSteps, spreadHits, planLaneHits, laneHitsBetween, planBar} from './rhythm-steps-model.mjs';
export {ID_PATTERN, exactSignedText, gridLevels, gridAlignment, formFromGrid, gridFromForm, strongestRole,
  planPolyrhythm, planAddLevel, planLevelAccents, planShiftGrid, planRotateGrid} from './rhythm-references-model.mjs';

// The tempo map: table rows, points, dragging, and what a change moves.
export {canonicalSignedText, tempoRows, tempoStartText, tempoMapFromRows, sameTempoMap, planTempoMap, insertTempoPoint,
  tempoAt, removeTempoPoint, moveTempoPoint, rationaliseBeat, rationaliseBpm, dragTempoPoint,
  tempoChangeCounts} from './rhythm-tempo-model.mjs';
export {formatTempoEditor, parseTempoEditor} from './tempo-editor.mjs';

// Which timing edits a selection allows, and why not.
export {mixedBeat, timingEdits} from './rhythm-editing-model.mjs';

// MIDI files, alone or with the tuning files that go with them.
export {BEND_RANGES, DEFAULT_BEND, midiAvailability, exportMidi, describeReport} from './midi-export.mjs';
