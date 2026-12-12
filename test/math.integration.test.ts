import { describe, it, expect } from 'vitest';
import * as src from '../src/index';
import * as browser from '../public/xen-tune-core.browser.js';
for (const m of [src, browser as typeof src])
  describe(m === src ? 'source' : 'bundle', () => {
    const v = m.parseExactInterval,
      two = v('2'),
      q = (n: number, d = 1) => m.BigRational.from(BigInt(n), BigInt(d));
    const map = m.catalogMapping('meantone'),
      basis = m.createPrimeBasis([2n, 3n, 5n]);
    it('normalizes whole expressions and round trips notation', () => {
      const a = m.parseEdStep('7\\12');
      for (const expr of [
        m.makeMulExpr([a, m.parseEdStep('5\\12')]),
        m.makePowExpr(m.parseEdStep('1\\12'), 12n),
      ])
        expect(m.evaluateIntervalExprExactly(expr).eq(q(2))).toBe(true);
      expect(m.isIntervalExprExactlyEvaluable(a)).toBe(false);
      expect(m.formatEdStep(m.parseEdStep('-6\\13<3>'))).toBe('-6\\13<3/1>');
      expect(m.parseMapping(m.formatMapping(map), basis).matrix).toEqual(map.matrix);
      expect(m.valSteps(m.parseVal('<12 19 28]', basis), v('3/2'))).toBe(7n);
      expect(() => v('2^(1/12')).toThrow();
      expect(() => m.parseEdStep('7\\0')).toThrow();
    });
    it('retains generating pairs, chord partials, limits and composite coordinates', () => {
      const d = m.oddLimitDiamond(15);
      expect(d).toHaveLength(49);
      expect(d.flatMap((c) => c.pairs)).toHaveLength(64);
      expect(d[0]!.pairs.length).toBe(8);
      expect(m.harmonicSegment(8n, 16n, 'subharmonic').map((x) => x.partial)).toEqual([
        16n,
        15n,
        14n,
        13n,
        12n,
        11n,
        10n,
        9n,
        8n,
      ]);
      const chord = m.analyzeJiChord(['1', '5/4', '3/2'].map(v), map.subgroup);
      expect(chord.partials).toEqual([4n, 5n, 6n]);
      expect(chord.fundamental.eq(q(1, 4))).toBe(true);
      const distance = m.jiDistance(v('81/64'), v('5/4'));
      expect(distance.benedettiHeight).toBe(6480n);
      expect(distance.tenneyHeight).toBeCloseTo(Math.log2(6480));
      const s = m.createTemperamentSubgroup(['2', '3', '7/5'].map(v));
      for (const point of m.jiLattice(s, [
        [0n, 1n],
        [-1n, 1n],
        [0n, 2n],
      ]))
        expect(m.subgroupCoordinates(s, point.interval)).toEqual(point.coordinates);
      expect(() => m.oddLimitDiamond(64)).toThrow();
    });
    it('separates nearest rounding from homomorphic mapping and compares ED embeddings', () => {
      const s = m.createPrimeTemperamentSubgroup([2n, 3n, 5n, 7n, 11n]);
      const val = m.patentVal(12n, s);
      const a = m.analyzeEd(val, 12n, two, [v('11/9')]);
      expect(a.points[0]).toMatchObject({ steps: 4n, nearest: 3n, consistent: false });
      expect(m.nearestEdIndex(v('-1\\24'), 12n, two)).toBe(0n);
      expect(m.commonEd(12n, 18n)).toEqual({ divisions: 36n, left: 3n, right: 2n });
      expect(m.edValTuning(val, 12n, two).generators[0]).toEqual(v('1\\12'));
      expect(m.rankEqualDivisions(s, two, [v('3/2')], [12n, 53n])[0]!.divisions).toBe(53n);
      expect(() => m.edValTuning(val, 19n, two)).toThrow();
    });
    it('handles saturated kernels, joins, meets and both basis changes', () => {
      const s = map.subgroup,
        a = m.createMapping(s, [[12n, 19n, 28n]]),
        b = m.createMapping(s, [[19n, 30n, 44n]]);
      expect(m.mappingsEquivalent(m.joinTemperaments(a, b), map)).toBe(true);
      expect(m.mappingsEquivalent(m.meetTemperaments(map, a), a)).toBe(true);
      expect(m.commaLatticeInfo(s, [[-8n, 8n, -2n]])).toEqual({
        rank: 1,
        index: 2n,
        saturated: false,
      });
      expect(m.mappingsEquivalent(m.mappingFromCommas(s, [v('(81/80)^2')]), map)).toBe(true);
      expect(m.temperamentComplexity(map).squaredCovolume).toBe(33n);
      const changed = m.rebaseTemperament(
        map,
        m.createTemperamentSubgroup(['2', '3/2', '5/4'].map(v))
      );
      expect(m.rebaseTemperament(changed, s).matrix).toEqual(map.matrix);
      const t = m.createTemperamentGeneratorTuning(map, [two, v('5^(1/4)')]);
      const other = m.changeGeneratorBasis(t, [
        [1n, 1n],
        [0n, -1n],
      ]);
      for (const x of s.basis)
        expect(m.realizeTemperamentInterval(t, x).interval).toEqual(
          m.realizeTemperamentInterval(other, x).interval
        );
      expect(() =>
        m.changeGeneratorBasis(t, [
          [2n, 0n],
          [0n, 1n],
        ])
      ).toThrow();
      const errors = m.compareGeneratorTunings(map, [
        m.weilEuclideanTuning(map),
        m.constrainedWeilEuclideanTuning(map),
      ]);
      expect(errors[0]!.rmsError).toBeLessThanOrEqual(errors[1]!.rmsError);
    });
    it('discovers exact boundary ranges and handles multi-MOS', () => {
      const levels = m.discoverMos(v('3/2'), two, 53).levels;
      expect(levels.map((x) => x.cardinality)).toEqual([2, 3, 5, 7, 12, 17, 29, 41, 53]);
      for (const l of levels) {
        expect(
          m.equalIntervalValues(m.realizeMosSteps(l.pattern, 'test', l.large, l.small).period, two)
        ).toBe(true);
        expect(Number(l.lower.num) / Number(l.lower.den)).toBeLessThan(Math.log2(1.5));
        expect(Number(l.upper.num) / Number(l.upper.den)).toBeGreaterThan(Math.log2(1.5));
      }
      expect(m.discoverMos(v('7\\12'), two).equalDivision).toBe(12);
      expect(m.discoverMos(v('6\\13<3>'), v('3')).equalDivision).toBe(13);
      const p = m.createMosPattern(10, 4);
      expect(m.mosBrightness(p)).toHaveLength(7);
      expect(m.mosParent(m.mosDaughters(p).hard)?.notation).toBe(p.notation);
      expect(m.mosEmbeddings(5, 2, 31)).toEqual([{ a: 5, b: 2, L: 5, s: 3 }]);
    });
    it('writes a matched SCL/KBM, TUN and 408 byte MTS dump', () => {
      const ref = m.createTuningPitchReference(
        'et',
        m.createEqualDivisionTuning({ id: 'et', rootHz: 440, period: two, divisions: 12 })
      );
      const k = m.mapKeyboard(ref, 69);
      expect(m.exportScl(k).trim().split('\n').slice(-1)).toEqual(['2/1']);
      expect(m.exportKbm(k).split('\n').slice(1, 8)).toEqual([
        '12',
        '0',
        '127',
        '69',
        '69',
        '440',
        '12',
      ]);
      expect(m.exportTun(k)).toContain('note 69 = 6900.0000000000');
      const { bytes, unchanged } = m.exportMts(k);
      expect(bytes.length).toBe(408);
      expect(unchanged).toEqual([]);
      expect(bytes.slice(1, -1).reduce((a, x) => a ^ x)).toBe(0);
      for (let i = 0; i < 128; i++)
        expect([...bytes.slice(22 + i * 3, 25 + i * 3)]).toEqual([i, 0, 0]);
      const shifted = m.mapKeyboard(ref, 100);
      expect(() => m.exportMts(shifted)).toThrow();
      expect(m.exportMts(shifted, { outOfRange: 'unchanged' }).unchanged).toHaveLength(31);
    });
  });
