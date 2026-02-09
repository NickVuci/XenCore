import { IntervalExpr } from '../core/types';
import { SymbolicPeriodClass } from '../period/mod';
import { SymbolicGeneratorStack } from './stack';

export interface GeneratorsScaleSpec {}

export interface BuildScaleFromGeneratorInput {
  stack: SymbolicGeneratorStack;
  periodClass: SymbolicPeriodClass;
}

export interface SymbolicGeneratorScale {
  periodClass: SymbolicPeriodClass;
  degrees: readonly IntervalExpr[];
}
