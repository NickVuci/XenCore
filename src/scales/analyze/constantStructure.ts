import { BigRational } from '../../core/bigRational';
import { InvariantViolationError } from '../../core/errors';
import { SymbolicScale } from '../types';
import { buildExactScaleStepPattern } from '../pattern/stepPattern';

export interface ScalesAnalyzeConstantStructureSpec {}

export interface ConstantStructureDistanceSummary {
  genericDistance: bigint;
  distinctSpecificIntervalCount: number;
  specificIntervalsAsc: readonly BigRational[];
}

export interface ConstantStructureAnalysis {
  isConstantStructure: boolean;
  cardinality: bigint;
  byDistance: readonly ConstantStructureDistanceSummary[];
}

function compareBigRationalAscending(a: BigRational, b: BigRational): -1 | 0 | 1 {
  const order = a.cmp(b);
  if (order !== 0) {
    return order;
  }

  const left = a.toFractionString();
  const right = b.toFractionString();
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

export function analyzeConstantStructure(scale: SymbolicScale): ConstantStructureAnalysis {
  const pattern = buildExactScaleStepPattern(scale);
  const period = pattern.period;
  const members = pattern.membersAscending;
  const cardinality = BigInt(members.length);
  const byDistance: ConstantStructureDistanceSummary[] = [];

  for (let genericDistance = 1; genericDistance < members.length; genericDistance += 1) {
    const specific = new Map<string, BigRational>();

    for (let start = 0; start < members.length; start += 1) {
      const startValue = members[start];
      if (startValue === undefined) {
        throw new InvariantViolationError(
          'Constant-structure analysis encountered an undefined scale member.',
        );
      }

      const rawEndIndex = start + genericDistance;
      let interval: BigRational;
      if (rawEndIndex < members.length) {
        const endValue = members[rawEndIndex];
        if (endValue === undefined) {
          throw new InvariantViolationError(
            'Constant-structure analysis encountered an undefined target member.',
          );
        }
        interval = endValue.div(startValue);
      } else {
        const wrappedIndex = rawEndIndex % members.length;
        const wrappedValue = members[wrappedIndex];
        if (wrappedValue === undefined) {
          throw new InvariantViolationError(
            'Constant-structure analysis encountered an undefined wrapped member.',
          );
        }
        interval = wrappedValue.mul(period).div(startValue);
      }

      specific.set(interval.toFractionString(), interval);
    }

    const specificIntervalsAsc = [...specific.values()].sort((left, right) =>
      compareBigRationalAscending(left, right),
    );

    byDistance.push({
      genericDistance: BigInt(genericDistance),
      distinctSpecificIntervalCount: specific.size,
      specificIntervalsAsc,
    });
  }

  const seenSpecific = new Set<string> ();
  const isConstantStructure = byDistance.every(summary => summary.specificIntervalsAsc.every(interval => {
    const key = interval.toFractionString();
    if (seenSpecific.has(key)) return false;
    seenSpecific.add(key);
    return true;
  }));

  return {
    isConstantStructure,
    cardinality,
    byDistance,
  };
}

export function isConstantStructure(scale: SymbolicScale): boolean {
  return analyzeConstantStructure(scale).isConstantStructure;
}
