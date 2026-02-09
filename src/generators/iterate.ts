import { evaluateIntervalExprExactly } from '../convert/exact/predicates';
import { canonicalizeIntervalExpr } from '../core/equality';
import { InvariantViolationError } from '../core/errors';
import { IntervalExpr, makeMulExpr, makePowExpr } from '../core/types';

export interface GeneratorsIterateSpec {}

export interface SymbolicGeneratorIterationState {
  step: bigint;
  value: IntervalExpr;
}

export interface SymbolicGeneratorIterationRequest {
  generator: IntervalExpr;
  start: IntervalExpr;
  steps: bigint;
}

export function iterateGenerator(
  request: SymbolicGeneratorIterationRequest,
): readonly SymbolicGeneratorIterationState[] {
  if (request.steps < 1n) {
    throw new InvariantViolationError(
      'Generator iteration requires steps >= 1.',
    );
  }

  const generator = canonicalizeIntervalExpr(request.generator);
  const start = canonicalizeIntervalExpr(request.start);

  // Phase 5 exact-only contract: iteration inputs must be exactly evaluable.
  evaluateIntervalExprExactly(generator);
  evaluateIntervalExprExactly(start);

  const states: SymbolicGeneratorIterationState[] = [];

  for (let step = 0n; step < request.steps; step += 1n) {
    const value =
      step === 0n
        ? start
        : canonicalizeIntervalExpr(
            makeMulExpr([start, makePowExpr(generator, step)]),
          );
    states.push({
      step,
      value,
    });
  }

  return states;
}
