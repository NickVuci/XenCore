import { ExactIntervalValue } from '../core/intervalValue';
import { InvariantViolationError } from '../core/errors';
import { createGeneratorScale } from '../scales/exactScale';
import { createTuningReference, TuningReference } from './reference';
import {
  RegularTemperamentMapping,
  createTemperamentGeneratorTuning,
} from '../temperament/mapping';

export interface ChainSpec {
  readonly period: ExactIntervalValue;
  readonly generator: ExactIntervalValue;
  readonly count: number;
  readonly down: number;
  readonly mapping?: RegularTemperamentMapping;
}
const chains = new WeakMap<TuningReference, ChainSpec>();
export function chainConstruction(t: TuningReference) {
  return chains.get(t);
}
export function createChainTuning(id: string, rootHz: number, recipe: ChainSpec) {
  const { period, generator, count, down, mapping } = recipe;
  if (!Number.isSafeInteger(down) || down < 0 || down >= count)
    throw new InvariantViolationError('Expected a generator chain including the root.');
  if (mapping) createTemperamentGeneratorTuning(mapping, [period, generator]);
  const chain = createGeneratorScale({ id, period, generator, start: -BigInt(down), count });
  const t = createTuningReference({
    id,
    rootHz,
    period,
    members: chain.degrees.map((d) => ({ id: d.id, interval: d.interval })),
  });
  chains.set(t, Object.freeze({ period, generator, count, down, ...(mapping ? { mapping } : {}) }));
  return t;
}
