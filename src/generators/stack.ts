import { IntervalExpr } from '../core/types';
import { SymbolicPeriodClass } from '../period/mod';

export interface GeneratorsStackSpec {}

export interface SymbolicGeneratorStackInput {
  generator: IntervalExpr;
  period: IntervalExpr;
  count: bigint;
  includeUnison?: boolean;
}

export interface SymbolicGeneratorStack {
  periodClass: SymbolicPeriodClass;
  members: readonly IntervalExpr[];
}
