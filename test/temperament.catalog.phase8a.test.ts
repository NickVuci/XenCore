import { describe, expect, it } from 'vitest';

import { createPrimeBasis } from '../src/basis/basis';
import { toMonzoInBasis } from '../src/convert/exact/rational';
import { BigRational } from '../src/core/bigRational';
import { TEMPERAMENT_CATALOG, findCatalogTemperament } from '../src/temperament/catalog';
import { mappingFromCommas } from '../src/temperament/algebra';
import { canonicalMapping, createMapping, tempersOut } from '../src/temperament/algebra';

const ratio = (text: string) => {
  const [n, d] = text.split('/');
  return BigRational.from(BigInt(n ?? '0'), BigInt(d ?? '1'));
};

describe('temperament/catalog phase 8A', () => {
  it('holds the 47 Temperament Lab entries with unique keys', () => {
    expect(TEMPERAMENT_CATALOG).toHaveLength(47);
    expect(new Set(TEMPERAMENT_CATALOG.map((entry) => entry.key)).size).toBe(47);
  });

  it('tempers out every listed comma in every entry', () => {
    for (const entry of TEMPERAMENT_CATALOG) {
      const basis = createPrimeBasis(entry.basis);
      const mapping = createMapping(basis, entry.mapping);
      for (const comma of entry.commas) {
        expect(tempersOut(mapping, toMonzoInBasis(ratio(comma), basis))).toBe(true);
      }
    }
  });

  it('is fully determined by its commas: canonical mapping equals the mapping from commas', () => {
    for (const entry of TEMPERAMENT_CATALOG) {
      const basis = createPrimeBasis(entry.basis);
      const mapping = createMapping(basis, entry.mapping);
      const fromCommas = mappingFromCommas(
        basis,
        entry.commas.map((comma) => toMonzoInBasis(ratio(comma), basis)),
      );
      expect(fromCommas.matrix).toEqual(canonicalMapping(mapping).matrix);
    }
  });

  it('marks the playground core set', () => {
    const core = TEMPERAMENT_CATALOG.filter((entry) => entry.core).map((entry) => entry.key).sort();
    expect(core).toEqual([
      'magic', 'magic7', 'mavila', 'meantone', 'miracle7', 'orwell',
      'pajara7', 'porcupine', 'porcupine7', 'septimal', 'superpyth',
    ]);
    expect(findCatalogTemperament('meantone')?.commas).toEqual(['81/80']);
    expect(findCatalogTemperament('nonexistent')).toBe(undefined);
  });
});
