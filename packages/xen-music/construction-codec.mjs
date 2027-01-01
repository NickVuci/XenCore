import * as m from '../xen-math/index.mjs';
import {
  record,
  array,
  integer,
  string,
  bigintString,
  rationalString,
  reject,
} from './strict-json.mjs';
const key = m.intervalValueKey;

export function tuningConstruction(t) {
  const d = m.divisionConstruction(t),
    c = m.chainConstruction(t);
  if (d)
    return {
      construction: {
        kind: 'division',
        ...d.division,
        span: key(d.division.span),
        repetition: d.repetition,
      },
    };
  if (!c) return {};
  const map = c.mapping;
  return {
    construction: {
      kind: 'chain',
      generator: key(c.generator),
      count: c.count,
      down: c.down,
      mapping: map
        ? { basis: map.subgroup.basis.map(key), rows: map.matrix.map((row) => row.map(String)) }
        : null,
    },
  };
}
export function readConstructedTuning(t, r, read, p) {
  let rebuilt;
  if (r?.kind === 'division') {
    record(r, ['kind', 'family', 'span', 'divisions', 'direction', 'repetition'], [], p);
    const { family, divisions, direction, repetition } = r;
    rebuilt = m.createIntervalDivisionTuning({
      id: t.id,
      rootHz: t.rootHz,
      repetition,
      division: { family, span: read(r.span, p + '.span'), divisions, direction },
    });
  } else if (r?.kind === 'chain') {
    record(r, ['kind', 'generator', 'count', 'down', 'mapping'], [], p);
    let mapping;
    if (r.mapping !== null) {
      record(r.mapping, ['basis', 'rows'], [], p);
      const basis = array(r.mapping.basis, 16, p, 1).map((s) => read(s, p));
      const rows = array(r.mapping.rows, 2, p, 2).map((row) =>
        array(row, 16, p, 1).map((x) => bigintString(x, 128, p))
      );
      mapping = m.createRegularTemperamentMapping(m.createTemperamentSubgroup(basis), rows);
    }
    rebuilt = m.createChainTuning(t.id, t.rootHz, {
      period: t.period,
      generator: read(r.generator, p),
      count: r.count,
      down: r.down,
      mapping,
      // Not a field of its own: the members that are saved say whether notes on one pitch were kept apart.
      aliases: t.members.length === r.count,
    });
  } else reject('KIND', p, 'unknown tuning construction.');
  if (
    (rebuilt.period ? key(rebuilt.period) : null) !== (t.period ? key(t.period) : null) ||
    t.members.length !== rebuilt.members.length ||
    t.members.some(
      (x, i) =>
        x.id !== rebuilt.members[i].id ||
        key(x.interval) !== key(rebuilt.members[i].interval) ||
        x.label !== rebuilt.members[i].label
    )
  )
    reject('PROVENANCE', p, 'tuning differs from construction.');
  return rebuilt;
}
export function mosWire(base) {
  const r = m.mosConstruction(base);
  if (!r) return {};
  const d = r.pattern.degrees,
    rotation = Number(d[0].id.slice(2));
  const word = m
    .rotateMosPattern(r.pattern, -rotation)
    .degrees.map((x) => x.outgoing)
    .join('');
  return {
    mos: { word, rotation, large: key(r.large), small: key(r.small), weights: r.weights ?? null },
  };
}
export function readMos(base, r, read, p, selection) {
  record(r, ['word', 'rotation', 'large', 'small', 'weights'], [], p);
  const word = string(r.word, 256, p);
  const pattern = m.rotateMosPattern(
    m.parseMosPattern(word),
    integer(r.rotation, 0, word.length - 1, p)
  );
  if (selection) {
    const { t, ids } = selection;
    const weights = array(r.weights, 2, p, 2).map((w) => m.parseFraction(rationalString(w, p)));
    const scale = m.createMosSelection(base.id, t, ids, pattern, ...weights);
    const recipe = m.mosConstruction(scale);
    if (key(recipe.large) !== r.large || key(recipe.small) !== r.small)
      reject('PROVENANCE', p, 'MOS steps differ from selected tuning.');
    return scale;
  }
  const result =
    r.weights === null
      ? m.realizeMosSteps(pattern, base.id, read(r.large, p), read(r.small, p))
      : m.realizeMosWeights(
          pattern,
          base.id,
          base.period,
          ...array(r.weights, 2, p, 2).map((w) => m.parseFraction(rationalString(w, p)))
        );
  const rows = (s) => s.degrees.flatMap((d) => d.provenance.map((q) => [q.id, key(q.source)]));
  if (
    !base.period ||
    key(result.period) !== key(base.period) ||
    key(result.large) !== r.large ||
    key(result.small) !== r.small ||
    JSON.stringify(rows(base)) !== JSON.stringify(rows(result.scale))
  )
    reject('PROVENANCE', p, 'MOS differs from construction.');
  return result.scale;
}
