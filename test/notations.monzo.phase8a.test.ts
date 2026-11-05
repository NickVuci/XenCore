import { describe, expect, it } from 'vitest';

import { createPrimeBasis } from '../src/basis/basis';
import { toMonzoInBasis } from '../src/convert/exact/rational';
import { BigRational } from '../src/core/bigRational';
import { InvariantViolationError } from '../src/core/errors';
import { formatMapping, formatMonzo, formatVal, parseMonzo, parseVal } from '../src/notations/monzo';
import { createMapping, patentVal } from '../src/temperament/mapping';

const basis5 = createPrimeBasis([2n, 3n, 5n]);

describe('notations/monzo phase 8A', () => {
  it('formats monzos, vals and mappings', () => {
    expect(formatMonzo(toMonzoInBasis(BigRational.from(81n, 80n), basis5))).toBe('[-4 4 -1⟩');
    expect(formatVal(patentVal(12n, basis5))).toBe('⟨12 19 28]');
    expect(formatMapping(createMapping(basis5, [[1n, 1n, 0n], [0n, 1n, 4n]]))).toBe('[⟨1 1 0] ⟨0 1 4]}');
  });

  it('parses monzos and vals with either bracket style', () => {
    expect(parseMonzo('[-4 4 -1⟩', basis5).exponents).toEqual([-4n, 4n, -1n]);
    expect(parseMonzo('[-4, 4, -1>', basis5).exponents).toEqual([-4n, 4n, -1n]);
    expect(parseVal('⟨12 19 28]', basis5).entries).toEqual([12n, 19n, 28n]);
    expect(parseVal('<12 19 28]', basis5).entries).toEqual([12n, 19n, 28n]);
  });

  it('rejects malformed input and length mismatches', () => {
    expect(() => parseMonzo('-4 4 -1', basis5)).toThrow(InvariantViolationError);
    expect(() => parseMonzo('[-4 4⟩', basis5)).toThrow(InvariantViolationError);
    expect(() => parseVal('⟨12 x 28]', basis5)).toThrow(InvariantViolationError);
  });
});
