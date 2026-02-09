import { IntervalExpr } from '../../core/types';
import { buildGeneratorStack } from '../../generators/stack';
import { SymbolicScale, SymbolicScaleOrder } from '../types';

export interface ScalesBuildFromGeneratorSpec {}

export interface BuildScaleFromGeneratorRequest {
  generator: IntervalExpr;
  period: IntervalExpr;
  count: bigint;
  includeUnison?: boolean;
  order?: SymbolicScaleOrder;
}

export function buildScaleFromGenerator(
  input: BuildScaleFromGeneratorRequest,
): SymbolicScale {
  const stackInput = {
    generator: input.generator,
    period: input.period,
    count: input.count,
    ...(input.includeUnison !== undefined
      ? { includeUnison: input.includeUnison }
      : {}),
    ...(input.order !== undefined ? { order: input.order } : {}),
  };

  const stack = buildGeneratorStack({
    ...stackInput,
  });

  return {
    periodClass: stack.periodClass,
    members: stack.members,
  };
}
