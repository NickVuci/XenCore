import {beatToSeconds, createConstantTempoMap, secondsToBeat} from '../../packages/xen-rhythm/index.mjs';
import {getDefinition} from '../../packages/xen-audio/sound/index.mjs';
import {createMixer, getSampleAsset, mixReport, realiseLane, TARGETS} from '../../packages/xen-audio/xensound/index.mjs';
import {definitionAvailable, instrumentFor, soundReport} from './sound-document.mjs';

const defaultTempoMap = createConstantTempoMap(120);
const MAX_TAIL_SECONDS = 30;

export function hasProjectAsset(sound, id) {
  const expected = sound.assets[id];
  const actual = getSampleAsset(id)?.manifest;
  return !!actual && actual.sha256 === expected?.sha256 && actual.frames === expected.frames &&
    actual.sampleRate === expected.sampleRate;
}

export function projectSoundReport(sound, ids) {
  return soundReport(sound, ids, {assetAvailable: id => hasProjectAsset(sound, id)});
}

export function playableInstrument(sound, eventId) {
  const assigned = instrumentFor(sound, eventId);
  if (assigned && definitionAvailable(assigned.definition)) return assigned;
  const fallback = sound?.defaultInstrument ? sound.instruments[sound.defaultInstrument] : null;
  return fallback && definitionAvailable(fallback.definition) ? fallback : null;
}

function instrumentEvent(event, sound, {start, fromSeconds, tempoMap}) {
  const instrument = playableInstrument(sound, event.voiceId);
  if (!instrument) return event;
  const engine = getDefinition(instrument.definition.id, instrument.definition.version).engine;
  const source = sound.events[event.voiceId]?.expression;
  const expression = {};
  if (source) {
    const supports = target => TARGETS[target].engines.includes(engine);
    const automation = Object.entries(source.automation ?? {}).filter(([target]) => supports(target));
    const modulators = source.modulators?.filter(modulator => supports(modulator.target));
    if (automation.length) expression.automation = Object.fromEntries(automation.map(([target, lane]) =>
      [target, realiseLane(lane, {eventOnsetSeconds: start,
        eventOnsetBeat: secondsToBeat(tempoMap, start), beatToSeconds: beat => beatToSeconds(tempoMap, beat)})]));
    if (modulators?.length) expression.modulators = modulators;
  }
  return {...event, instrument, dynamic: event.gain, seed: event.voiceId,
    busId: sound.routing[instrument.instanceId],
    ...(Object.keys(expression).length ? {expression, expressionElapsed: Math.max(0, fromSeconds - start)} : {})};
}

/** Decorate audio events without editing the musical project or touching the audio context. */
export function resolveSound(audioEvents, sound, {project, fromSeconds = 0, tempoMap = defaultTempoMap} = {}) {
  if (!sound) return {events: audioEvents, report: projectSoundReport(null, [])};
  const starts = new Map(project.events.map(event => [event.id, event.start]));
  const report = projectSoundReport(sound, audioEvents.map(event => event.voiceId));
  const events = audioEvents.map(event => instrumentEvent(event, sound, {start: starts.get(event.voiceId),
    fromSeconds, tempoMap}));
  return {events, report};
}

export function soundPlayback(audio, getDocument, onReport = () => {}) {
  return async (audioEvents, {project, fromSeconds, musicalEnd, isCurrent}) => {
    const doc = getDocument();
    const sound = doc.sound;
    if (!sound) return null;
    const {events, report} = resolveSound(audioEvents, sound, {project, fromSeconds, tempoMap: doc.project.tempoMap ?? defaultTempoMap});
    onReport(report);
    const instruments = [...new Set(events.flatMap(event => event.instrument ? [event.instrument] : []))];
    const requiredAssets = new Set(instruments.flatMap(instrument =>
      getDefinition(instrument.definition.id, instrument.definition.version).engine === 'xs-sample'
        ? instrument.values.zones.map(zone => zone.assetId) : []));
    const missing = [...requiredAssets].filter(id => !hasProjectAsset(sound, id));
    if (missing.length) throw new Error('Locate the missing sample assets or use the built-in oscillator for the affected events: ' + missing.join(', '));
    if (!instruments.length && !sound.mix) return null;

    await audio.prepareInstruments(instruments);
    if (!isCurrent()) return null;
    const releaseCost = sound.mix ? audio.reserveAudioCost(mixReport(sound.mix).costOVE) : null;
    let mixer;
    try {
      if (sound.mix) mixer = createMixer(audio, sound.mix, {compensate: true});
      const tails = new Map(instruments.map(instrument => [instrument, audio.getInstrumentInfo(instrument).tailSeconds]));
      let tailSeconds = 0;
      for (const event of events) {
        const tail = event.instrument ? tails.get(event.instrument) : 0.06;
        tailSeconds = Math.max(tailSeconds, event.releaseAudioSeconds + fromSeconds - musicalEnd +
          tail + (mixer?.tailFor(event.busId) ?? 0));
      }
      return {
        events, tailSeconds: Math.min(tailSeconds, MAX_TAIL_SECONDS), latencySeconds: mixer?.latencySeconds() ?? 0,
        schedule(batch, options) {
          const frequency = [], instrument = [];
          for (const event of batch) (event.instrument ? instrument : frequency).push(event);
          return audio.scheduleVoiceWindow(frequency, instrument, {...options, direct: mixer?.directInput()});
        },
        dispose({fade}) {
          try { mixer?.dispose({fade}); } finally { releaseCost?.(); }
        }
      };
    } catch (error) {
      try { mixer?.dispose(); } finally { releaseCost?.(); }
      throw error;
    }
  };
}
