import { describe, expect, it } from 'vitest';

import { createPrimeBasis } from '../src/basis/basis';
import { fromMonzoInBasis, toMonzoInBasis } from '../src/convert/exact/rational';
import { BigRational } from '../src/core/bigRational';
import { InvariantViolationError } from '../src/core/errors';
import { commaBasis, mappingFromCommas } from '../src/temperament/algebra';
import { createMapping, mappingsEquivalent, tempersOut } from '../src/temperament/algebra';

const basis5 = createPrimeBasis([2n, 3n, 5n]);
const basis7 = createPrimeBasis([2n, 3n, 5n, 7n]);
const ratio = (text: string) => {
  const [n, d] = text.split('/');
  return BigRational.from(BigInt(n ?? '0'), BigInt(d ?? '1'));
};

describe('temperament/commas phase 8A', () => {
  it('finds the comma basis of a mapping, each comma oriented above 1/1', () => {
    const meantone = createMapping(basis5, [[1n, 1n, 0n], [0n, 1n, 4n]]);
    const commas = commaBasis(meantone);
    expect(commas).toHaveLength(1);
    expect(fromMonzoInBasis(commas[0]!).toFractionString()).toBe('81/80');
  });

  it('returns a basis that the mapping tempers out and that has the right size', () => {
    const septimal = createMapping(basis7, [[1n, 1n, 0n, -3n], [0n, 1n, 4n, 10n]]);
    const commas = commaBasis(septimal);
    expect(commas).toHaveLength(2);
    for (const comma of commas) {
      expect(tempersOut(septimal, comma)).toBe(true);
      expect(fromMonzoInBasis(comma).cmp(BigRational.fromInt(1))).toBe(1);
    }
  });

  it('builds the canonical mapping from commas', () => {
    const fromMeantone = mappingFromCommas(basis5, [toMonzoInBasis(ratio('81/80'), basis5)]);
    expect(fromMeantone.matrix).toEqual([[1n, 0n, -4n], [0n, 1n, 4n]]);

    const fromPajara = mappingFromCommas(basis7, [
      toMonzoInBasis(ratio('50/49'), basis7),
      toMonzoInBasis(ratio('64/63'), basis7),
    ]);
    expect(fromPajara.matrix).toEqual([[2n, 0n, 11n, 12n], [0n, 1n, -2n, -2n]]);
  });

  it('round-trips mapping → commas → mapping', () => {
    const orwell = createMapping(basis7, [[1n, 0n, 3n, 1n], [0n, 7n, -3n, 8n]]);
    expect(mappingsEquivalent(mappingFromCommas(basis7, commaBasis(orwell)), orwell)).toBe(true);
  });

  it('accepts redundant commas', () => {
    const commas = ['81/80', '126/125', '225/224'].map((text) => toMonzoInBasis(ratio(text), basis7));
    expect(mappingFromCommas(basis7, commas).matrix).toEqual([[1n, 0n, -4n, -13n], [0n, 1n, 4n, 10n]]);
  });

  it('gives just intonation when no commas are given', () => {
    expect(mappingFromCommas(basis5, []).matrix).toEqual([[1n, 0n, 0n], [0n, 1n, 0n], [0n, 0n, 1n]]);
    expect(commaBasis(createMapping(basis5, [[1n, 0n, 0n], [0n, 1n, 0n], [0n, 0n, 1n]]))).toEqual([]);
  });

  it('rejects commas on another basis and commas that remove everything', () => {
    expect(() => mappingFromCommas(basis5, [toMonzoInBasis(ratio('64/63'), basis7)])).toThrow(InvariantViolationError);
    const all = ['2/1', '3/1', '5/1'].map((text) => toMonzoInBasis(ratio(text), basis5));
    expect(() => mappingFromCommas(basis5, all)).toThrow(InvariantViolationError);
  });
});
