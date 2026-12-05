import * as S from '../../packages/xen-audio/sound/index.mjs';
import * as X from '../../packages/xen-audio/xensound/index.mjs';
import * as D from './sound-document.mjs';
import {projectEventIds} from './pitch-document.mjs';
import {hasProjectAsset, playableInstrument, projectSoundReport} from './sound-playback.mjs';
import {createSoundEditor} from './sound-editor.mjs';

const $ = id => globalThis.document.getElementById(id);
const presets = new Map([...S.BUILTIN_PRESETS, ...X.XENSOUND_PRESETS].map(preset => [preset.presetId, preset]));
const basic = 'Built-in oscillator';
const category = { 'Reference tones': 'Simple', Mallets: 'Bells and bars', Strings: 'Pads' };

function labelFor(instance) { return instance?.name ?? basic; }

function uniqueId(sound) {
  let index = 1;
  while (Object.hasOwn(sound?.instruments ?? {}, 'i' + index)) index++;
  return 'i' + index;
}

let generated;
async function generatedSample() {
  if (!generated) generated = X.registerReferenceTone().catch(error => { generated = null; throw error; });
  return generated;
}

async function assetPCM(file, manifest) {
  if (file.size > Math.max(manifest.frames * 8 + 65536, 1024 * 1024))
    throw new RangeError('The file is too large for this asset.');
  const bytes = await file.arrayBuffer();
  if (/\.f32(le)?$/i.test(file.name)) {
    if (bytes.byteLength !== manifest.frames * 4) throw new RangeError('The file has the wrong frame count.');
    const view = new DataView(bytes);
    return Float32Array.from({length: manifest.frames}, (_, i) => view.getFloat32(4 * i, true));
  }
  const context = new OfflineAudioContext(1, 64, manifest.sampleRate);
  const decoded = await context.decodeAudioData(bytes);
  if (decoded.numberOfChannels !== 1) throw new RangeError('The sample must be mono.');
  return decoded.getChannelData(0);
}

export function createSoundControls({audio, document, selection, commit, notice}) {
  let key, loss, previewRevision = 0, assetRevision = 0, storedSound, storedProject;
  const choice = $('sound-choice'), level = $('sound-level'), assetChoice = $('sound-locate-choice');
  const current = () => document().sound;
  const ids = () => [...selection()];
  const defaultInstance = sound => D.instrumentFor(sound, null);
  const editor = createSoundEditor({audio, document, selection, commit, notice, uniqueId});

  function updateCost() { editor.updateCost(); }
  function action(fn) {
    return async event => {
      event?.preventDefault();
      try { await fn(event); } catch (error) { notice('Sound: ' + error.message, true); }
    };
  }

  function pickerInstance() {
    const selected = ids(), sound = current();
    if (!selected.length) return defaultInstance(sound);
    const instances = new Set(selected.map(id => D.instrumentFor(sound, id)));
    return instances.size === 1 ? instances.values().next().value : null;
  }

  function describeChoice() {
    const [kind, id] = choice.value.split(/:(.*)/s);
    $('sound-preset-description').textContent = kind === 'preset' ? presets.get(id).description || presets.get(id).tags.join(', ')
      : kind === 'instance' ? 'Use a shared project instrument.' : '';
  }

  function syncPicker(sound, selected) {
    const previous = choice.value;
    const options = [new Option(selected.length ? 'Use project default' : basic, 'default')];
    const instances = Object.values(sound?.instruments ?? {});
    if (instances.length) {
      const group = globalThis.document.createElement('optgroup');
      group.label = 'Project instruments';
      for (const instance of instances) group.append(new Option(instance.name, 'instance:' + instance.instanceId));
      options.push(group);
    }
    const groups = new Map();
    for (const preset of presets.values()) {
      const label = category[preset.category] ?? preset.category;
      if (!groups.has(label)) {
        const group = globalThis.document.createElement('optgroup');
        group.label = label;
        groups.set(label, group); options.push(group);
      }
      const group = groups.get(label);
      group.append(new Option(preset.name, 'preset:' + preset.presetId));
    }
    choice.replaceChildren(...options);
    if ([...choice.options].some(option => option.value === previous)) choice.value = previous;
    const instance = pickerInstance();
    const distinct = new Set(selected.map(id => D.instrumentFor(sound, id)));
    const assignment = distinct.size > 1 ? 'Mixed instruments' : labelFor(instance);
    $('sound-assignment').textContent = selected.length
      ? 'Selection (' + selected.length + '): ' + assignment + ' · Default: ' + labelFor(defaultInstance(sound))
      : 'Project default: ' + assignment;
    $('sound-apply').textContent = selected.length ? 'Assign to selection' : 'Set project default';
    const gain = instance?.values['output.level'];
    $('sound-level-form').hidden = !instance || !D.definitionAvailable(instance.definition) || !Number.isFinite(gain);
    if (!$('sound-level-form').hidden) {
      const reference = presets.get(instance.presetOrigin?.presetId)?.values['output.level'] || 1;
      level.max = String(Math.min(12, 20 * Math.log10(8 / reference)));
      level.value = String(gain > 0 ? Math.max(-12, Number((20 * Math.log10(gain / reference)).toFixed(2))) : -12);
      level.dataset.reference = String(reference);
    }
    describeChoice();
  }

  function syncLoss(doc) {
    loss = projectSoundReport(doc.sound, projectEventIds(doc.project));
    $('sound-loss').hidden = loss.ok;
    if (loss.ok) return;
    const rows = [
      ...loss.unavailableInstruments.map(item => item.name + ' (' + item.definition + ') unavailable. ' +
        (item.eventIds.length ? 'Affected events: ' + item.eventIds.join(', ') + '. Playback uses the default when available.' : 'No assigned events.')),
      ...loss.missingAssets.map(item => 'Missing sample ' + item.assetId + '. ' +
        (item.eventIds.length ? 'Affected events: ' + item.eventIds.join(', ') + '.' : 'No assigned events.')),
      ...loss.inactiveLanes.map(item => 'Event ' + item.eventId + ': ' + item.target + ' is inactive for its instrument.')
    ];
    $('sound-loss-message').textContent = 'Some sound settings are unavailable.';
    $('sound-loss-details').replaceChildren(...rows.map(message => {
      const row = globalThis.document.createElement('li'); row.textContent = message; return row;
    }));
    const previous = assetChoice.value;
    assetChoice.replaceChildren(...loss.missingAssets.map(item => new Option(item.assetId)));
    if (loss.missingAssets.some(item => item.assetId === previous)) assetChoice.value = previous;
    $('sound-locate-label').hidden = !loss.missingAssets.length;
    const unavailable = [...loss.unavailableInstruments.map(item => item.instanceId), ...loss.missingAssets.flatMap(item => item.instanceIds)];
    $('sound-use-default').hidden = !unavailable.includes(doc.sound.defaultInstrument) &&
      ![...loss.unavailableInstruments, ...loss.missingAssets].some(item => item.eventIds.length);
  }

  function sync({assets = false} = {}) {
    const doc = document(), sound = doc.sound, selected = ids();
    const nextKey = JSON.stringify(selected);
    if (key !== nextKey || storedSound !== sound || storedProject !== doc.project || assets) {
      if (storedSound !== sound) {
        const expected = sound?.assets['xs.reference-tone'];
        if (expected && !hasProjectAsset(sound, expected.assetId)) {
          const version = ++assetRevision;
          void generatedSample().then(() => {
            if (version === assetRevision && current() === sound && hasProjectAsset(sound, expected.assetId)) sync({assets: true});
          }).catch(() => {});
        }
      }
      const pickerChanged = key !== nextKey || storedSound !== sound;
      key = nextKey; storedSound = sound; storedProject = doc.project;
      if (pickerChanged) syncPicker(sound, selected);
      syncLoss(doc);
      editor.sync();
    }
  }

  choice.addEventListener('change', describeChoice);
  $('sound-apply').addEventListener('click', action(async () => {
    const selected = ids(), before = document();
    const [kind, id] = choice.value.split(/:(.*)/s);
    const preset = kind === 'preset' ? presets.get(id) : null;
    const sample = preset?.presetId === 'xs.sample-reference' ? await generatedSample() : null;
    if (before !== document()) throw new Error('The project changed. Choose the instrument again.');
    const label = preset?.name ?? (kind === 'instance' ? before.sound.instruments[id].name : selected.length ? 'project default' : basic);
    commit(sound => {
      let next = sound, assigned = null;
      if (kind === 'instance') assigned = id;
      if (preset) {
        assigned = uniqueId(sound);
        if (sample) next = D.addAssetManifest(next, sample.manifest);
        next = D.addInstrument(next, S.instantiate(preset, {instanceId: assigned}));
      }
      if (!next && !assigned) return next;
      return selected.length ? D.assignInstrument(next, selected, assigned) : D.setDefaultInstrument(next, assigned);
    }, (selected.length ? 'Assign ' : 'Set default: ') + label);
  }));

  $('sound-level-form').addEventListener('submit', action(() => {
    const instance = pickerInstance();
    if (!instance || !Number.isFinite(level.valueAsNumber)) return;
    const gain = Number(level.dataset.reference) * 10 ** (level.valueAsNumber / 20);
    commit(sound => D.editInstrument(sound, instance.instanceId, {'output.level': Math.min(8, gain)}), 'Set level: ' + instance.name);
  }));

  $('sound-preview').addEventListener('click', action(async () => {
    const request = ++previewRevision;
    const [kind, id] = choice.value.split(/:(.*)/s);
    const sound = current(), preset = kind === 'preset' ? presets.get(id) : null;
    await audio.prepare({retryResume: true});
    if (preset?.presetId === 'xs.sample-reference') await generatedSample();
    const candidate = preset ? S.instantiate(preset, {instanceId: 'preview'}) :
      kind === 'instance' ? sound?.instruments[id] : defaultInstance(sound);
    if (candidate && !D.definitionAvailable(candidate.definition)) throw new Error(candidate.name + ' is unavailable.');
    if (!preset && candidate?.definition.id === 'xs.sample' && candidate.values.zones.some(zone => !hasProjectAsset(sound, zone.assetId)))
      throw new Error('Locate the sample asset before previewing.');
    if (candidate) await audio.prepareInstruments([candidate]);
    if (request !== previewRevision) return;
    audio.cancelGroup('sound-preview');
    const onset = audio.currentTime() + 0.03;
    const event = {voiceId: 'sound-preview', frequencyHz: 220, onsetAudioSeconds: onset, releaseAudioSeconds: onset + 0.5};
    if (candidate) audio.scheduleInstrumentVoices([{...event, instrument: candidate, dynamic: .14}], {groupId: 'sound-preview'});
    else audio.scheduleFrequencyVoices([{...event, gain: .14}], {groupId: 'sound-preview'});
  }));

  $('sound-use-default').addEventListener('click', action(() => {
    const unavailable = new Set([...loss.unavailableInstruments.map(item => item.instanceId), ...loss.missingAssets.flatMap(item => item.instanceIds)]);
    commit(sound => {
      const affected = projectEventIds(document().project).filter(id => unavailable.has(D.instrumentFor(sound, id)?.instanceId));
      const next = unavailable.has(sound.defaultInstrument) ? D.setDefaultInstrument(sound, null) : sound;
      return D.assignInstrument(next, affected, null);
    }, 'Use default for affected events');
  }));
  $('sound-locate').addEventListener('click', () => $('sound-asset-file').click());
  $('sound-asset-file').addEventListener('change', action(async event => {
    const file = event.target.files[0], id = assetChoice.value;
    event.target.value = '';
    const manifest = current()?.assets[id];
    if (!file || !manifest) return;
    await X.registerSampleAsset(manifest, await assetPCM(file, manifest));
    sync({assets: true}); notice('Sample located: ' + id + '.');
  }));

  $('sound-advanced').addEventListener('toggle', () => editor.sync());
  $('sound-expression').addEventListener('toggle', () => editor.sync());

  function startDraw(hz, eventId) {
    const sound = current(), instrument = playableInstrument(sound, eventId);
    if (!instrument) return audio.startVoiceHz(hz, {groupId: 'draw', gain: .10});
    let voice, live = true, target = hz;
    void (async () => {
      await audio.prepare({retryResume: true});
      if (instrument.definition.id === 'xs.sample' && instrument.values.zones.some(zone => !hasProjectAsset(sound, zone.assetId)))
        throw new Error('Locate the sample asset before auditioning.');
      await audio.prepareInstruments([instrument]);
      if (live) voice = audio.startInstrumentVoice(target, instrument, {groupId: 'draw', dynamic: .10});
    })().catch(error => { if (live) notice('Audition: ' + error.message, true); });
    return {release() { live = false; voice?.release(); }, retuneHz(next) { target = next; voice?.retuneHz(next); }};
  }
  function stopPreview() { previewRevision++; audio.cancelGroup('sound-preview'); }
  return {sync, updateCost, startDraw, stopPreview};
}
