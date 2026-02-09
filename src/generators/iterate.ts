import { IntervalExpr } from '../core/types';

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
