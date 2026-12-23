// The mathematics: XenCore's main entry point (`xencore`). All of it is the checked-in bundle of
// src/index.ts, which lessons load on its own as xen-tune-core.browser.js; there is no second
// implementation here. The audible range, which music, transport and sound share, is added to it.
export * from '../../public/xen-tune-core.browser.js';
export * from './frequency.mjs';
