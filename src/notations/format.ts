export interface NotationFormatSpec {}

import {
  ConvertNotationOptions,
  NotationConversionResult,
  convertIntervalNotation,
} from '../convert/universal/notation';
import { IntervalNotation } from './parse';

export interface FormatNotationInput {
  notation: IntervalNotation;
  value: string;
}

export function formatNotation(
  input: FormatNotationInput,
  target: IntervalNotation,
  options: ConvertNotationOptions,
): string {
  return convertIntervalNotation(input, target, options).value;
}

export function formatNotationDetailed(
  input: FormatNotationInput,
  target: IntervalNotation,
  options: ConvertNotationOptions,
): NotationConversionResult {
  return convertIntervalNotation(input, target, options);
}
