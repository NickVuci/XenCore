import {
  ExactIntervalValue,
  compareIntervalValues,
  divideIntervalValues,
  evaluateIntervalValueCents,
  evaluateIntervalValueRatio,
  composeIntervalValues,
} from '../core/intervalValue';
import { InvariantViolationError } from '../core/errors';
import { PitchReference, createPitchReferenceCollection } from '../tuning/collection';

export interface KeyboardMap {
  readonly rootKey: number;
  readonly rootHz: number;
  /** Positive ascending offsets including the period, excluding unison. */
  readonly intervals: readonly ExactIntervalValue[];
  readonly midiCents: readonly number[];
}
export function midiByte(n: number) {
  if (!Number.isSafeInteger(n) || n < 0 || n > 127)
    throw new InvariantViolationError('Expected a MIDI value from 0 to 127.');
  return n;
}
/** A chromatic keyboard starting at the first sounding degree. Coincident
 * aliases share one key. Origin and degree offsets are included exactly once. */
export function mapKeyboard(ref: PitchReference, rootKey = 60): KeyboardMap {
  createPitchReferenceCollection([ref]);
  midiByte(rootKey);
  if (!ref.period) throw new InvariantViolationError('Keyboard export requires a periodic scale.');
  const degrees = ref.members
    .map((x) => x.interval)
    .sort(compareIntervalValues)
    .filter((x, i, a) => !i || compareIntervalValues(a[i - 1]!, x) !== 0);
  const first = degrees[0]!,
    rootHz = ref.rootHz * evaluateIntervalValueRatio(composeIntervalValues(ref.origin, first));
  if (!Number.isFinite(rootHz) || rootHz <= 0)
    throw new InvariantViolationError('Invalid root frequency.');
  const offsets = degrees.map((v) => divideIntervalValues(v, first)),
    n = offsets.length;
  const cents = offsets.map(evaluateIntervalValueCents),
    span = evaluateIntervalValueCents(ref.period);
  const base = 6900 + 1200 * (Math.log2(rootHz) - Math.log2(440));
  const midiCents = Array.from({ length: 128 }, (_, i) => {
    const k = i - rootKey,
      q = Math.floor(k / n);
    return base + q * span + cents[k - q * n]!;
  });
  if (midiCents.some((c, i) => !Number.isFinite(c) || (i > 0 && c <= midiCents[i - 1]!)))
    throw new InvariantViolationError('Keyboard loses pitch resolution.');
  return Object.freeze({
    rootKey,
    rootHz,
    intervals: Object.freeze([...offsets.slice(1), ref.period]),
    midiCents: Object.freeze(midiCents),
  });
}
