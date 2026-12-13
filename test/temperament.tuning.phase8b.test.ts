import { describe, expect, it } from 'vitest';

import { createPrimeBasis } from '../src/basis/basis';
import { toMonzoInBasis } from '../src/convert/exact/rational';
import { BigRational } from '../src/core/bigRational';
import { InvariantViolationError } from '../src/core/errors';
import {
  constrainedWeilEuclideanTuning,
  justPrimeCents,
  minGeneratorForm,
  primeErrorsCents,
  primeLeastSquaresTuning,
  temperedMonzoCents,
  tuningMapCents,
  weilEuclideanTuning,
} from '../src/temperament/approx/tuning';
import { TEMPERAMENT_CATALOG, findCatalogTemperament } from '../src/temperament/catalog';
import { canonicalMapping, createMapping } from '../src/temperament/algebra';
import {
  CWE_GENERATOR_CENTS,
  PRIME_LEAST_SQUARES_GENERATOR_CENTS,
  WE_TUNING_CENTS,
} from './fixtures/temperamentFixtures';

const near = (actual: number | undefined, expected: number, tolerance: number) =>
  expect(Math.abs((actual ?? Number.NaN) - expected) <= tolerance).toBe(true);
const catalogMapping = (key: string) => {
  const entry = findCatalogTemperament(key);
  if (entry === undefined) throw new Error(`missing ${key}`);
  return createMapping(createPrimeBasis(entry.basis), entry.mapping);
};
const basis5 = createPrimeBasis([2n, 3n, 5n]);

describe('temperament/approx/tuning phase 8B', () => {
  it('gives just prime sizes', () => {
    const cents = justPrimeCents(basis5);
    near(cents[0], 1200, 1e-9);
    near(cents[1], 1901.955001, 1e-6);
    near(cents[2], 2786.313714, 1e-6);
  });

  it('reproduces CWE generators for the 44 catalog entries tuned that way (4 published on the Xen Wiki)', () => {
    let checked = 0;
    for (const [key, expected] of Object.entries(CWE_GENERATOR_CENTS)) {
      const tuning = constrainedWeilEuclideanTuning(catalogMapping(key));
      near(tuning.generatorsCents[1], expected, 1e-4);
      checked += 1;
    }
    expect(checked).toBe(44);
  });

  it('keeps the reference prime pure under CWE', () => {
    for (const entry of TEMPERAMENT_CATALOG) {
      const mapping = createMapping(createPrimeBasis(entry.basis), entry.mapping);
      const errors = primeErrorsCents(mapping, constrainedWeilEuclideanTuning(mapping));
      near(errors[0], 0, 1e-9);
    }
  });

  it('reproduces the legacy prime least-squares generators', () => {
    for (const [key, expected] of Object.entries(PRIME_LEAST_SQUARES_GENERATOR_CENTS)) {
      near(primeLeastSquaresTuning(catalogMapping(key)).generatorsCents[1], expected, 1e-4);
    }
  });

  it('matches Temperament Lab unconstrained Weil–Euclidean tunings', () => {
    for (const [key, expected] of Object.entries(WE_TUNING_CENTS)) {
      const tuning = weilEuclideanTuning(catalogMapping(key));
      near(tuning.generatorsCents[0], expected.p, 1e-6);
      near(tuning.generatorsCents[1], expected.g, 1e-6);
    }
  });

  it('computes tempered sizes of intervals and primes', () => {
    const meantone = catalogMapping('meantone');
    const tuning = constrainedWeilEuclideanTuning(meantone);
    const third = temperedMonzoCents(meantone, tuning, toMonzoInBasis(BigRational.from(5n, 4n), basis5));
    near(third, 4 * 696.6512 - 2400, 4e-4);
    const comma = temperedMonzoCents(meantone, tuning, toMonzoInBasis(BigRational.from(81n, 80n), basis5));
    near(comma, 0, 1e-9);
    expect(tuningMapCents(meantone, tuning)).toHaveLength(3);
  });

  it('puts rank-2 mappings in min-generator form (generator at most half the period)', () => {
    const meantone = canonicalMapping(catalogMapping('meantone'));
    const result = minGeneratorForm(meantone, constrainedWeilEuclideanTuning(meantone));
    expect(result.mapping.matrix).toEqual([[1n, 2n, 4n], [0n, -1n, -4n]]);
    near(result.tuning.generatorsCents[0], 1200, 1e-9);
    near(result.tuning.generatorsCents[1], 1200 - 696.6512, 1e-4);

    const pajara = canonicalMapping(catalogMapping('pajara7'));
    const pajaraForm = minGeneratorForm(pajara, constrainedWeilEuclideanTuning(pajara));
    near(pajaraForm.tuning.generatorsCents[0], 600, 1e-9);
    near(pajaraForm.tuning.generatorsCents[1], 107.3438, 1e-4);
  });

  it('rejects min-generator form for mappings that are not rank 2', () => {
    const twelve = createMapping(basis5, [[12n, 19n, 28n]]);
    expect(() => minGeneratorForm(twelve, constrainedWeilEuclideanTuning(twelve))).toThrow(
      InvariantViolationError,
    );
  });
});
