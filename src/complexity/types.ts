// TODO: Define complexity metric types.
export interface ComplexityTypesSpec {}

export interface ExactIntervalComplexity {
  supportSize: number;
  maxAbsExponent: bigint;
  maxNumeratorExponent: bigint;
  maxDenominatorExponent: bigint;
}
