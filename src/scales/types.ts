import { IntervalExpr } from '../core/types';
import { SymbolicPeriodClass } from '../period/mod';

export interface ScalesTypesSpec {}

export interface SymbolicScale {
  periodClass: SymbolicPeriodClass;
  members: readonly IntervalExpr[];
}

export interface SymbolicScaleDegree {
  degree: number;
  interval: IntervalExpr;
}
