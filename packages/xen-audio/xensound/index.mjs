// xen-audio/xensound — B.05.3+ synthesis, analysis, modulation and mixing layer (decision D-025).
// Importing this module registers its definitions, engines and the expression handler with the shared
// xen-audio voice shell. The workstation does not import it (no workstation integration before the
// B.05.8 approval).
import './register.mjs';
export * from './spectra.mjs';
export * from './dissonance.mjs';
export * from './optimise.mjs';
export * from './trajectory.mjs';
export * from './definitions.mjs';
export * from './modulation.mjs';
export * from './mixer.mjs';
export * from './assets.mjs';
export {WORKLET_SOURCE, WORKLET_PROCESSORS, loadWorklets, workletsReady} from './worklets.mjs';
export {ADDITIVE_COST, NATIVE_FIREFOX_PARTIAL_LIMIT, nativePartialLimit, additiveCost} from './engines/additive.mjs';
export {OPERATOR_COST, fmCost, pmCost, carsonBandwidth, aliasFreeLimitHz} from './engines/operators.mjs';
export {SAMPLE_COST, sampleCost} from './engines/sample.mjs';
export {XENSOUND_PRESETS, getXensoundPreset} from './presets.mjs';
