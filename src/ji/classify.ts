// TODO: Define just intonation classification contracts.
export interface JiClassifySpec {}

import { BigRational } from '../core/bigRational';
import { InvariantViolationError } from '../core/errors';

function removeFactorsOfTwo(n: bigint): bigint {
  while (n % 2n === 0n) {
    n /= 2n;
  }
  return n;
}

export function oddLimitOfBigRational(x: BigRational): bigint {
  if (x.num <= 0n) {
    throw new InvariantViolationError(
      'Odd limit is defined only for strictly positive intervals.',
    );
  }

  const absNum = x.num < 0n ? -x.num : x.num;
  const absDen = x.den < 0n ? -x.den : x.den;

  const oddNum = removeFactorsOfTwo(absNum);
  const oddDen = removeFactorsOfTwo(absDen);

  return oddNum >= oddDen ? oddNum : oddDen;
}
