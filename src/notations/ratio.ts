import { BigRational } from '../core/bigRational';
import { NonExactOperationError } from '../core/errors';

const INTEGER_PATTERN = /^[+-]?\d+$/;
const FRACTION_PATTERN = /^([+-]?\d+)\/([+-]?\d+)$/;

const parseSignedInteger = (value: string): bigint => {
  const sign = value[0];
  const digits = sign === '+' || sign === '-' ? value.slice(1) : value;
  const magnitude = BigInt(digits);

  if (sign === '-') {
    return -magnitude;
  }

  return magnitude;
};

export function parseFraction(input: string): BigRational {
  const trimmed = input.trim();

  if (INTEGER_PATTERN.test(trimmed)) {
    return BigRational.from(parseSignedInteger(trimmed));
  }

  const fractionMatch = trimmed.match(FRACTION_PATTERN);
  if (fractionMatch !== null) {
    const [, rawNum, rawDen] = fractionMatch;
    if (rawNum === undefined || rawDen === undefined) {
      throw new NonExactOperationError(`Invalid rational fraction notation: "${input}"`);
    }

    const num = parseSignedInteger(rawNum);
    const den = parseSignedInteger(rawDen);
    return BigRational.from(num, den);
  }

  // Use NonExactOperationError for notation parse failures that are not valid exact rationals.
  throw new NonExactOperationError(`Invalid rational fraction notation: "${input}"`);
}
