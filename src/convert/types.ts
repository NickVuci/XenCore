// TODO: Define conversion-related types.
export interface ConvertTypesSpec {}

export type RoundingMode = 'halfUp' | 'halfEven' | 'floor' | 'ceil' | 'trunc';

export type PrecisionSpec =
  | {
      kind: 'fixed';
      /** digits after decimal point (>= 0) */
      decimals: number;
    }
  | {
      kind: 'sig';
      /** significant digits (>= 1) */
      digits: number;
    };

export type ToleranceSpec =
  | {
      kind: 'abs';
      /** absolute tolerance in the output unit domain (e.g., cents), represented as a decimal string */
      value: string;
    }
  | {
      kind: 'rel';
      /** relative tolerance (unitless), represented as a decimal string */
      value: string;
    };

export interface UniversalFormatOptions {
  precision: PrecisionSpec;
  rounding: RoundingMode;
}

export interface ApproxCompareOptions {
  tolerance: ToleranceSpec;
}
