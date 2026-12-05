// OfflineAudioContext wrapped so createXenAudioEngine's readiness checks pass while every node and
// the clock stay real. Used by the PCM tests, the benchmarks and the XenSound lab's measurements.
export function offlineAdapter(ctx) {
  return {state: 'running', get currentTime() { return ctx.currentTime; }, sampleRate: ctx.sampleRate, destination: ctx.destination,
    addEventListener() {}, removeEventListener() {},
    createGain: ctx.createGain.bind(ctx), createOscillator: ctx.createOscillator.bind(ctx),
    createWaveShaper: ctx.createWaveShaper.bind(ctx), createBiquadFilter: ctx.createBiquadFilter.bind(ctx),
    createBufferSource: ctx.createBufferSource.bind(ctx), createBuffer: ctx.createBuffer.bind(ctx),
    createPeriodicWave: ctx.createPeriodicWave.bind(ctx)};
}
