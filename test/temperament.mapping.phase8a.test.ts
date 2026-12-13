import { describe, expect, it } from 'vitest';

import { createPrimeBasis } from '../src/basis/basis';
import { toMonzoInBasis } from '../src/convert/exact/rational';
import { BigRational } from '../src/core/bigRational';
import { InvariantViolationError } from '../src/core/errors';
import {
  canonicalMapping,
  createMapping,
  createVal,
  joinVals,
  mapMonzo,
  mappingsEquivalent,
  patentVal,
  supportingEdos,
  tempersOut,
  valTempersOut,
} from '../src/temperament/algebra';
import { PATENT_VALS_2_13 } from './fixtures/temperamentFixtures';

const basis5 = createPrimeBasis([2n, 3n, 5n]);
const basis7 = createPrimeBasis([2n, 3n, 5n, 7n]);
const basis13 = createPrimeBasis([2n, 3n, 5n, 7n, 11n, 13n]);
const ratio = (text: string) => {
  const [n, d] = text.split('/');
  return BigRational.from(BigInt(n ?? '0'), BigInt(d ?? '1'));
};
const monzo = (text: string, basis = basis5) => toMonzoInBasis(ratio(text), basis);
const meantone = createMapping(basis5, [[1n, 1n, 0n], [0n, 1n, 4n]]);

describe('temperament/mapping phase 8A', () => {
  it('computes exact patent vals for 5–72-EDO over 2.3.5.7.11.13', () => {
    for (const [divisions, expected] of Object.entries(PATENT_VALS_2_13)) {
      const val = patentVal(BigInt(divisions), basis13);
      expect(val.entries).toEqual(expected.map((value) => BigInt(value)));
    }
  });

  it('computes patent vals for other equaves', () => {
    expect(patentVal(13n, basis7, BigRational.from(3n)).entries).toEqual([8n, 13n, 19n, 23n]);
  });

  it('rejects invalid divisions and equaves', () => {
    expect(() => patentVal(0n, basis5)).toThrow(InvariantViolationError);
    expect(() => patentVal(12n, basis5, BigRational.from(1n, 2n))).toThrow(InvariantViolationError);
  });

  it('maps monzos to generator counts', () => {
    // 5/4 = four fifths up, two octaves down.
    expect(mapMonzo(meantone, monzo('5/4'))).toEqual([-2n, 4n]);
    expect(mapMonzo(meantone, monzo('3/2'))).toEqual([0n, 1n]);
    expect(mapMonzo(meantone, monzo('81/80'))).toEqual([0n, 0n]);
  });

  it('decides which commas are tempered out', () => {
    expect(tempersOut(meantone, monzo('81/80'))).toBe(true);
    expect(tempersOut(meantone, monzo('128/125'))).toBe(false);
    const twelve = patentVal(12n, basis5);
    expect(valTempersOut(twelve, monzo('81/80'))).toBe(true);
    expect(valTempersOut(twelve, monzo('128/125'))).toBe(true);
    expect(valTempersOut(twelve, monzo('250/243'))).toBe(false);
  });

  it('rejects mismatched bases and rank-deficient mappings', () => {
    expect(() => mapMonzo(meantone, monzo('7/4', basis7))).toThrow(InvariantViolationError);
    expect(() => createMapping(basis5, [[1n, 2n, 3n], [2n, 4n, 6n]])).toThrow(InvariantViolationError);
    expect(() => createMapping(basis5, [[1n, 2n]])).toThrow(InvariantViolationError);
    expect(() => createVal(basis5, [12n, 19n])).toThrow(InvariantViolationError);
  });

  it('puts mappings in canonical form (defactored Hermite normal form)', () => {
    expect(canonicalMapping(meantone).matrix).toEqual([[1n, 0n, -4n], [0n, 1n, 4n]]);
    const enfactored = createMapping(basis5, [[2n, 2n, 0n], [0n, 1n, 4n]]);
    expect(canonicalMapping(enfactored).matrix).toEqual([[1n, 0n, -4n], [0n, 1n, 4n]]);
    expect(mappingsEquivalent(meantone, enfactored)).toBe(true);
  });

  it('joins EDOs into the temperament they share', () => {
    const join = (a: bigint, b: bigint, basis = basis5) =>
      joinVals([patentVal(a, basis), patentVal(b, basis)]).matrix;
    expect(join(12n, 19n)).toEqual([[1n, 0n, -4n], [0n, 1n, 4n]]);
    expect(join(19n, 22n)).toEqual([[1n, 0n, 2n], [0n, 5n, 1n]]);
    expect(join(12n, 22n, basis7)).toEqual([[2n, 0n, 11n, 12n], [0n, 1n, -2n, -2n]]);
    expect(join(22n, 31n, basis7)).toEqual([[1n, 0n, 3n, 1n], [0n, 7n, -3n, 8n]]);
    expect(join(31n, 41n, basis7)).toEqual([[1n, 1n, 3n, 3n], [0n, 6n, -7n, -2n]]);
    expect(join(19n, 31n, basis7)).toEqual([[1n, 0n, -4n, -13n], [0n, 1n, 4n, 10n]]);
  });

  it('lists the EDOs whose patent vals support a temperament', () => {
    expect(supportingEdos(meantone, 72n)).toEqual(
      [5n, 7n, 12n, 19n, 24n, 26n, 31n, 36n, 38n, 43n, 45n, 50n, 55n, 57n, 62n, 67n, 69n],
    );
    const orwell = createMapping(basis7, [[1n, 0n, 3n, 1n], [0n, 7n, -3n, 8n]]);
    expect(supportingEdos(orwell, 72n)).toEqual([9n, 22n, 31n, 40n, 44n, 53n, 62n]);
  });
});
