// B.05.3 xs-additive engine. Two explicit runtimes (D-005, D-027):
//  native  — one phase-offset OscillatorNode + taper gain (+ optional decay gain) per partial. Exact
//            exponential frequency ramps, as the accepted oscillator voice.
//  worklet — one AudioWorkletNode sine bank per voice (xs-additive-bank): per-sample phase
//            accumulation, the taper evaluated per sample, constant main-thread cost per voice.
// Both follow the nominal trajectory × ratio, apply the smooth Nyquist taper (D-026) and the B.05.2
// amplitude envelope. Neither ever changes the nominal pitch (D-009).
import {checkNyquist} from '../definitions.mjs';
import {taperPlan, taperGain, scheduleTrajectory, applyPlan, lowestNominal, trajectoryEnd} from '../trajectory.mjs';
import {envelopeStage, discard, phaseWave, RETUNE_TIME_CONSTANT} from './common.mjs';
import {loadWorklets, requireWorklets} from '../worklets.mjs';

/**
 * Cost model in OVE (one basic oscillator voice = 1). Upper bounds of the B.05.3 Chromium measurements
 * (bench/xensound-cost.mjs; docs/xensound/b05-3-xensound-cost-chromium.json): native ≈ 1.05–1.22 OVE
 * per partial, worklet ≈ 1.2 + 0.21 OVE per partial. Every partial counts, including partials a
 * particular voice will skip because they lie above the taper for its whole trajectory.
 */
export const ADDITIVE_COST = Object.freeze({nativeBase: 0.6, nativePartial: 1.35, nativeDecay: 0.5, workletBase: 1.5, workletPartial: 0.3});

export function additiveCost(values) {
  checkNyquist(values);
  const partials = values.spectrum.partials;
  if (values.runtime === 'worklet') return ADDITIVE_COST.workletBase + ADDITIVE_COST.workletPartial * partials.length;
  return ADDITIVE_COST.nativeBase + partials.reduce((s, p) => s + ADDITIVE_COST.nativePartial + (p.decay > 0 ? ADDITIVE_COST.nativeDecay : 0), 0);
}

function buildNative(v) {
  const {context, values, at, release, hz, points, resources} = v;
  const sr = context.sampleRate, start = values['nyquist.start'], stop = values['nyquist.end'];
  const stage = envelopeStage(v), nodes = [...stage.nodes], sources = [], partials = [];
  try {
    const end = release === null ? trajectoryEnd(points) : Math.max(trajectoryEnd(points), release - at);
    for (const p of values.spectrum.partials) {
      if (p.amplitude === 0) continue;
      // A scheduled voice never instantiates a partial that stays above the taper end for its whole
      // trajectory (it would be multiplied by zero throughout). Held voices keep every partial for retuning.
      if (release !== null && lowestNominal(hz, points) * p.ratio >= stop * sr) continue;
      const osc = context.createOscillator(), gain = context.createGain();
      nodes.push(osc, gain);
      osc.setPeriodicWave(phaseWave(context, resources, p.phase));
      scheduleTrajectory(osc.frequency, hz, points, at, p.ratio);
      gain.gain.value = 0;
      applyPlan(gain.gain, taperPlan({ratio: p.ratio, hz, points, end, sampleRate: sr, start, stop, scale: p.amplitude}), at);
      osc.connect(gain);
      if (p.decay > 0) {
        const decay = context.createGain();
        nodes.push(decay);
        decay.gain.value = 1;
        decay.gain.setValueAtTime(1, at);
        decay.gain.setTargetAtTime(0, at, p.decay);   // exact e^(−t/τ) (modal synthesis, S7)
        gain.connect(decay);
        decay.connect(stage.input);
      } else gain.connect(stage.input);
      sources.push(osc);
      partials.push({osc, gain, ratio: p.ratio, amplitude: p.amplitude});
    }
    for (const s of sources) s.start(at);
    if (stage.stopAt !== null) for (const s of sources) s.stop(stage.stopAt);
    return {
      sources, nodes, stopAt: stage.stopAt,
      targets: {'pitch.offset': {unit: 'cents', params: partials.map(p => p.osc.detune)}},
      release(t) { const stopAt = stage.releaseAt(t); for (const s of sources) s.stop(stopAt); return stopAt; },
      retune(next, now) {
        for (const p of partials) {
          p.osc.frequency.setTargetAtTime(next * p.ratio, now, RETUNE_TIME_CONSTANT);
          p.gain.gain.setTargetAtTime(p.amplitude * taperGain(next * p.ratio, sr, start, stop), now, RETUNE_TIME_CONSTANT);
        }
      }
    };
  } catch (error) { discard(sources, nodes); throw error; }
}

function buildWorklet(v) {
  const {context, values, at, release, hz, points, resources} = v;
  const sr = context.sampleRate;
  const stage = envelopeStage(v), nodes = [...stage.nodes], sources = [];
  try {
    const list = values.spectrum.partials.filter(p => p.amplitude > 0);
    const node = new AudioWorkletNode(resources.raw, 'xs-additive-bank', {numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
      processorOptions: {ratios: list.map(p => p.ratio), amps: list.map(p => p.amplitude), phases: list.map(p => p.phase),
        decays: list.map(p => p.decay), startFrame: Math.round(at * sr), taperStart: values['nyquist.start'], taperEnd: values['nyquist.end']}});
    nodes.push(node);
    const frequency = node.parameters.get('frequency');
    scheduleTrajectory(frequency, hz, points, at, 1);
    const life = context.createConstantSource();
    life.offset.value = 0;
    nodes.push(life);
    life.connect(node);
    node.connect(stage.input);
    sources.push(life);
    life.start(at);
    if (stage.stopAt !== null) life.stop(stage.stopAt);
    return {
      sources, nodes, stopAt: stage.stopAt,
      targets: {'pitch.offset': {unit: 'cents', params: [node.parameters.get('detune')]}},
      release(t) { const stopAt = stage.releaseAt(t); life.stop(stopAt); return stopAt; },
      retune(next, now) { frequency.setTargetAtTime(next, now, RETUNE_TIME_CONSTANT); }
    };
  } catch (error) { discard(sources, nodes); throw error; }
}

export const ADDITIVE_ENGINE = Object.freeze({
  engineId: 'xs-additive', engineVersion: 1,
  costPerVoice: additiveCost,
  tailSeconds: values => values['amp.release'],
  async prepare({resources, values}) { if (values.runtime === 'worklet') await loadWorklets(resources); },
  build: v => {
    if (v.values.runtime === 'worklet') { requireWorklets(v.resources); return buildWorklet(v); }
    return buildNative(v);
  }
});
