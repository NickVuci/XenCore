import { BigRational } from '../core/bigRational';
import { lcm } from '../core/bigint';
import { InvariantViolationError } from '../core/errors';
import {
  ExactIntervalValue,
  evaluateIntervalValueCents,
  powerIntervalValue,
  divideIntervalValues,
} from '../core/intervalValue';
import {
  createRegularTemperamentMapping,
  createTemperamentGeneratorTuning,
  TemperamentSubgroup,
  temperamentKernelBasis,
} from '../temperament/mapping';
import { Val, patentVal, valSteps, nearestEdIndex } from '../temperament/algebra';

/** Embedding factors within a shared period. */
export function commonEd(a: bigint, b: bigint) {
  if (a <= 0n || b <= 0n) throw new InvariantViolationError('Expected positive division counts.');
  const divisions = lcm(a, b);
  return { divisions, left: divisions / a, right: divisions / b };
}
export function edValTuning(val: Val, n: bigint, period: ExactIntervalValue) {
  if (n <= 0n || n > 4096n || valSteps(val, period) !== n)
    throw new InvariantViolationError(
      'The val must map this period to the requested division count.'
    );
  const mapping = createRegularTemperamentMapping(val.subgroup, [val.entries]);
  return createTemperamentGeneratorTuning(mapping, [
    powerIntervalValue(period, BigRational.from(1n, n)),
  ]);
}
/** Consistency is relative to an explicit test set. A patent val on a composite
 * equave may itself miss the requested number of steps. Report this separately. */
export function analyzeEd(
  val: Val,
  n: bigint,
  period: ExactIntervalValue,
  intervals: readonly ExactIntervalValue[]
) {
  if (!intervals.length || intervals.length > 512)
    throw new InvariantViolationError('Expected 1–512 test intervals.');
  const points = intervals.map((interval) => {
    const steps = valSteps(val, interval),
      nearest = nearestEdIndex(interval, n, period);
    const realized = powerIntervalValue(period, BigRational.from(steps, n));
    const centsError = evaluateIntervalValueCents(divideIntervalValues(realized, interval));
    return {
      interval,
      steps,
      nearest,
      realized,
      centsError,
      absoluteError: Math.abs(centsError),
      consistent: steps === nearest,
    };
  });
  const mapping = createRegularTemperamentMapping(val.subgroup, [val.entries]);
  const periodSteps = valSteps(val, period);
  return {
    val,
    divisions: n,
    periodSteps,
    periodMatches: periodSteps === n,
    points,
    kernel: temperamentKernelBasis(mapping),
    consistent: periodSteps === n && points.every((p) => p.consistent),
    maxError: Math.max(...points.map((x) => x.absoluteError)),
    rmsError: Math.sqrt(points.reduce((a, x) => a + x.centsError ** 2, 0) / points.length),
  };
}
export function rankEqualDivisions(
  s: TemperamentSubgroup,
  period: ExactIntervalValue,
  intervals: readonly ExactIntervalValue[],
  counts: readonly bigint[]
) {
  if (!counts.length || counts.length > 512 || counts.length * intervals.length > 8192)
    throw new InvariantViolationError('ED ranking work limit.');
  return counts
    .map((n) => analyzeEd(patentVal(n, s, period), n, period, intervals))
    .sort((a, b) => a.rmsError - b.rmsError || Number(a.divisions - b.divisions));
}
