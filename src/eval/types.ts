// TODO: Define evaluator types.
export interface EvalTypesSpec {}

import { UniversalFormatOptions } from '../convert/types';

export type EvaluationMode = 'exact' | 'approx';

export interface EvaluatorFormatContext {
  format: UniversalFormatOptions;
}
