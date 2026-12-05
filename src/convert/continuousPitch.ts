import { InvariantViolationError } from '../core/errors';

/** Numerical workstation pitch in cents above 1 Hz. Not a musical tonic. */
export interface PeriodGuide {
  index: number;
  pitch: number;
}

function continuousFinite(value: number, label: string): number {
  if (!Number.isFinite(value)) {
    throw new InvariantViolationError(label + ' must be finite.');
  }
  return value;
}

function continuousPositive(value: number, label: string): number {
  continuousFinite(value, label);
  if (value <= 0) {
    throw new InvariantViolationError(label + ' must be positive.');
  }
  return value;
}

function continuousIndex(value: number): number {
  if (!Number.isSafeInteger(value)) {
    throw new InvariantViolationError('Period index exceeds safe integer range.');
  }
  return value === 0 ? 0 : value;
}

/** Approximate conversion; exact ratio operations remain in the symbolic core. */
export function ratioToCents(ratio: number): number {
  return 1200 * Math.log2(continuousPositive(ratio, 'Ratio'));
}

export function centsToRatio(cents: number): number {
  return continuousPositive(2 ** (continuousFinite(cents, 'Cents') / 1200), 'Evaluated ratio');
}

export function hzToPitch(hz: number): number {
  return ratioToCents(continuousPositive(hz, 'Frequency'));
}

export function pitchToHz(pitch: number): number {
  return centsToRatio(pitch);
}

export function intervalBetween(fromPitch: number, toPitch: number): number {
  return continuousFinite(
    continuousFinite(toPitch, 'Target pitch') - continuousFinite(fromPitch, 'Source pitch'),
    'Interval',
  );
}

export function transpose(pitch: number, cents: number): number {
  return continuousFinite(
    continuousFinite(pitch, 'Pitch') + continuousFinite(cents, 'Interval'),
    'Transposed pitch',
  );
}

export function hzToRelativePitch(hz: number, rootHz: number): number {
  return intervalBetween(hzToPitch(rootHz), hzToPitch(hz));
}

export function relativePitchToHz(cents: number, rootHz: number): number {
  return pitchToHz(transpose(hzToPitch(rootHz), cents));
}

/** Linear in logarithmic pitch; exponential in frequency. No extrapolation. */
export function interpolatePitch(from: number, to: number, fraction: number): number {
  continuousFinite(from, 'Source pitch');
  continuousFinite(to, 'Target pitch');
  continuousFinite(fraction, 'Interpolation fraction');
  if (fraction < 0 || fraction > 1) {
    throw new InvariantViolationError('Interpolation fraction must be in [0, 1].');
  }
  return continuousFinite(from * (1 - fraction) + to * fraction, 'Interpolated pitch');
}

/** All period operations use positive period cents, never a mandatory octave. */
export function periodPitch(rootPitch: number, periodCents: number, index: number): number {
  continuousPositive(periodCents, 'Period');
  return transpose(rootPitch, continuousIndex(index) * periodCents);
}

/** Returns the root-relative representative in [0, periodCents). */
export function reduceToPeriod(pitch: number, rootPitch: number, periodCents: number): number {
  continuousPositive(periodCents, 'Period');
  const remainder = intervalBetween(rootPitch, pitch) % periodCents;
  const result = remainder < 0 ? remainder + periodCents : remainder;
  return result === 0 || result === periodCents ? 0 : result;
}

/** Nearest repeated root in cents; an exact midpoint chooses the higher index. */
export function nearestPeriodPitch(pitch: number, rootPitch: number, periodCents: number): PeriodGuide {
  continuousPositive(periodCents, 'Period');
  const index = continuousIndex(Math.round(intervalBetween(rootPitch, pitch) / periodCents));
  return { index, pitch: periodPitch(rootPitch, periodCents, index) };
}

/**
 * Ascending guides within inclusive bounds. Rejects oversized requests instead
 * of allocating unbounded arrays or silently dropping guides.
 */
export function periodGuidesInRange(
  minPitch: number,
  maxPitch: number,
  rootPitch: number,
  periodCents: number,
  maxGuides: number = 4096,
): PeriodGuide[] {
  continuousPositive(periodCents, 'Period');
  continuousFinite(rootPitch, 'Root pitch');
  if (intervalBetween(minPitch, maxPitch) < 0) {
    throw new InvariantViolationError('Pitch range must be ordered.');
  }
  if (!Number.isSafeInteger(maxGuides) || maxGuides < 1 || maxGuides > 100000) {
    throw new InvariantViolationError('Guide limit must be an integer in [1, 100000].');
  }
  // Check the adjacent candidate too: division may round at exact boundaries.
  let first = continuousIndex(Math.floor(intervalBetween(rootPitch, minPitch) / periodCents));
  let last = continuousIndex(Math.ceil(intervalBetween(rootPitch, maxPitch) / periodCents));
  if (periodPitch(rootPitch, periodCents, first) < minPitch) first = continuousIndex(first + 1);
  if (periodPitch(rootPitch, periodCents, last) > maxPitch) last = continuousIndex(last - 1);
  if (last < first) return [];
  const count = last - first + 1;
  if (!Number.isSafeInteger(count) || count > maxGuides) {
    throw new InvariantViolationError('Requested period guides exceed the guide limit.');
  }
  const guides: PeriodGuide[] = [];
  let previous = -Infinity;
  for (let i = 0; i < count; i += 1) {
    const index = continuousIndex(first + i);
    const pitch = periodPitch(rootPitch, periodCents, index);
    if (pitch < minPitch || pitch > maxPitch || pitch <= previous) {
      throw new InvariantViolationError('Period guides cannot be represented at this precision.');
    }
    guides.push({ index, pitch });
    previous = pitch;
  }
  return guides;
}
