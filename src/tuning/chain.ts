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
  /** Keep every note of the chain as a member, also those that fall on the same pitch, as 21 notes do in 10-EDO. */
  readonly aliases?: boolean;
}
const chains = new WeakMap<TuningReference, ChainSpec>();
export function chainConstruction(t: TuningReference) {
  return chains.get(t);
}
export function createChainTuning(id: string, rootHz: number, recipe: ChainSpec) {
  const { period, generator, count, down, mapping, aliases } = recipe;
  if (!Number.isSafeInteger(down) || down < 0 || down >= count)
    throw new InvariantViolationError('Expected a generator chain including the root.');
  if (mapping) createTemperamentGeneratorTuning(mapping, [period, generator]);
  const chain = createGeneratorScale({ id, period, generator, start: -BigInt(down), count });
  const t = createTuningReference({
    id,
    rootHz,
    period,
    members: chain.degrees.flatMap((d) =>
      (aliases ? d.provenance : [d]).map((x) => ({ id: x.id, interval: d.interval }))
    ),
  });
  const merged = !!aliases && chain.degrees.length < count;
  chains.set(
    t,
    Object.freeze({
      period,
      generator,
      count,
      down,
      ...(mapping ? { mapping } : {}),
      ...(merged ? { aliases: true } : {}),
    })
  );
  return t;
}
