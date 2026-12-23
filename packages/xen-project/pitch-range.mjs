// The pitches a project may use, in cents above 1 Hz: the audible range every part of the platform shares.
import {hzToPitch} from '../xen-math/index.mjs';
import {MIN_FREQUENCY,MAX_FREQUENCY} from '../xen-math/frequency.mjs';
export const MIN_PITCH=hzToPitch(MIN_FREQUENCY),MAX_PITCH=hzToPitch(MAX_FREQUENCY);
