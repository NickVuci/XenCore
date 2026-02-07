// TODO: Define core data types.
export interface CoreTypesSpec {}

export type ApproxSource = 'cents' | 'decimalRatio' | 'other';

export interface ApproxMeta {
  source: ApproxSource;
  precision?: import('../convert/types').PrecisionSpec;
  rounding?: import('../convert/types').RoundingMode;
  /** Optional original input string as provided by user. */
  original?: string;
  /** Optional short provenance note. */
  note?: string;
}

/**
 * ApproxRatio is NOT exact; it must never be treated as exact rational.
 * value must be stored as a decimal string to avoid JS float nondeterminism.
 * This type is a container for universal/evaluated results and parsed universal
 * notations; it does not imply any conversion has been performed.
 */
export interface ApproxRatio {
  kind: 'ApproxRatio';
  /**
   * Decimal string representing a frequency ratio (f2/f1) OR a derived value.
   */
  value: string;
  meta: ApproxMeta;
}
