import { describe, expect, it } from 'vitest';
import {
  InvariantViolationError, ratioToCents, centsToRatio, hzToPitch, pitchToHz,
  intervalBetween, transpose, hzToRelativePitch, relativePitchToHz,
  interpolatePitch, periodPitch, reduceToPeriod, nearestPeriodPitch,
  periodGuidesInRange, parseFraction,
} from '../src/index';

describe('continuous pitch (B.01.2)', () => {
  const root = hzToPitch(220);
  it('uses absolute cents above 1 Hz, not a mutable root or MIDI', () => {
    expect(hzToPitch(1)).toBe(0);
    expect(hzToPitch(2)).toBe(1200);
    expect(hzToPitch(0.5)).toBe(-1200);
    for (const hz of [0.01, 15, 73.33333333333333, 220, 437.123456789, 440, 16000, 1e100]) {
      expect(Math.abs(pitchToHz(hzToPitch(hz)) / hz - 1)).toBeLessThan(1e-12);
    }
    expect(hzToRelativePitch(440, 220)).toBeCloseTo(1200, 10);
    expect(relativePitchToHz(-1200, 220)).toBeCloseTo(110, 10);
    expect(relativePitchToHz(0, 432)).toBeCloseTo(432, 10);
  });
  it('round trips numerical ratios without display rounding', () => {
    for (const ratio of [0.25, 1, 1.5, 7 / 4, 2, 3, Math.sqrt(2)]) {
      expect(centsToRatio(ratioToCents(ratio))).toBeCloseTo(ratio, 12);
    }
    expect(parseFraction('7/4').toFractionString()).toBe('7/4');
    expect(ratioToCents(7 / 4)).toBeCloseTo(968.825906469125, 9);
  });
  it('supports signed intervals and continuous transposition', () => {
    expect(intervalBetween(100, -17.25)).toBe(-117.25);
    expect(transpose(-17.25, 117.25)).toBe(100);
    expect(pitchToHz(transpose(root, ratioToCents(3 / 2)))).toBeCloseTo(330, 10);
  });
  it('interpolates logarithmic pitch, including exact endpoints', () => {
    expect(interpolatePitch(10, 30, 0)).toBe(10);
    expect(interpolatePitch(10, 30, 1)).toBe(30);
    expect(interpolatePitch(30, 10, 0.25)).toBe(25);
    expect(pitchToHz(interpolatePitch(root, hzToPitch(880), 0.5))).toBeCloseTo(440, 10);
  });
  it('generates repeated roots for octave, tritave and arbitrary periods', () => {
    for (const ratio of [2, 3, 3 / 2, Math.sqrt(2), 1.013]) {
      const p = ratioToCents(ratio);
      for (const index of [-4, -1, 0, 1, 4]) {
        expect(pitchToHz(periodPitch(root, p, index)) / (220 * ratio ** index)).toBeCloseTo(1, 12);
      }
    }
  });
  it('reduces to a root-relative period class above and below the root', () => {
    expect(reduceToPeriod(99, 100, 10)).toBe(9);
    expect(reduceToPeriod(121, 100, 10)).toBe(1);
    expect(reduceToPeriod(80, 100, 10)).toBe(0);
    expect(reduceToPeriod(100, 100, 10)).toBe(0);
    expect(Object.is(reduceToPeriod(-20, 0, 10), -0)).toBe(false);
  });
  it('snaps in both directions with higher-pitch midpoint ties', () => {
    expect(nearestPeriodPitch(84, 100, 10)).toEqual({ index: -2, pitch: 80 });
    expect(nearestPeriodPitch(85, 100, 10)).toEqual({ index: -1, pitch: 90 });
    expect(nearestPeriodPitch(105, 100, 10)).toEqual({ index: 1, pitch: 110 });
    expect(nearestPeriodPitch(96, 100, 10)).toEqual({ index: 0, pitch: 100 });
    expect(nearestPeriodPitch(root + 700, root, 1200).index).toBe(1);
  });
  it('returns only inclusive visible guides in ascending order', () => {
    expect(periodGuidesInRange(80, 120, 100, 10)).toEqual(
      [-2, -1, 0, 1, 2].map(index => ({ index, pitch: 100 + index * 10 })),
    );
    expect(periodGuidesInRange(81, 89, 100, 10)).toEqual([]);
    expect(periodGuidesInRange(100, 100, 100, 10)).toEqual([{ index: 0, pitch: 100 }]);
    const p = ratioToCents(3 / 2);
    const guides = periodGuidesInRange(periodPitch(root, p, -2), periodPitch(root, p, 3), root, p);
    expect(guides.map(g => g.index)).toEqual([-2, -1, 0, 1, 2, 3]);
  });
  it('bounds dense guide requests and rejects invalid indexes', () => {
    expect(() => periodGuidesInRange(0, 100, 0, 0.001, 100)).toThrow(InvariantViolationError);
    expect(() => periodGuidesInRange(0, 10, 0, 1, 0)).toThrow(InvariantViolationError);
    expect(() => periodGuidesInRange(10, 0, 0, 1)).toThrow(InvariantViolationError);
    expect(() => periodPitch(0, 1, 0.5)).toThrow(InvariantViolationError);
    expect(() => nearestPeriodPitch(1, 0, 1e-30)).toThrow(InvariantViolationError);
  });
  it('rejects nonfinite and nonpositive inputs and numeric overflow', () => {
    for (const bad of [0, -1, NaN, Infinity, -Infinity]) {
      expect(() => hzToPitch(bad)).toThrow(InvariantViolationError);
      expect(() => ratioToCents(bad)).toThrow(InvariantViolationError);
      expect(() => periodPitch(root, bad, 1)).toThrow(InvariantViolationError);
      expect(() => reduceToPeriod(1, 0, bad)).toThrow(InvariantViolationError);
    }
    for (const bad of [NaN, Infinity, -Infinity]) {
      expect(() => pitchToHz(bad)).toThrow(InvariantViolationError);
      expect(() => transpose(0, bad)).toThrow(InvariantViolationError);
      expect(() => interpolatePitch(0, 1, bad)).toThrow(InvariantViolationError);
    }
    expect(() => centsToRatio(2e6)).toThrow(InvariantViolationError);
    expect(() => centsToRatio(-2e6)).toThrow(InvariantViolationError);
    expect(() => interpolatePitch(0, 1, -0.1)).toThrow(InvariantViolationError);
    expect(() => interpolatePitch(0, 1, 1.1)).toThrow(InvariantViolationError);
  });
  it('is independent of changing musical reference settings', () => {
    const stored = hzToPitch(437.123456);
    expect(nearestPeriodPitch(stored, hzToPitch(220), 1200).pitch).not.toBe(stored);
    expect(nearestPeriodPitch(stored, hzToPitch(432), 1200).pitch).not.toBe(stored);
    expect(pitchToHz(stored)).toBeCloseTo(437.123456, 9);
  });
});
