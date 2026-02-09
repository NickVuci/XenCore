import { InvariantViolationError } from '../../core/errors';
import { canonicalizeMv2NotationString } from './canonicalize';

export interface ScalesPatternParseSpec {}

export interface ParsedMv2Notation {
  largeCount: bigint;
  smallCount: bigint;
  canonical: string;
}

export function parseMv2Notation(input: string): ParsedMv2Notation {
  const canonical = canonicalizeMv2NotationString(input);
  const match = /^(\d+)L (\d+)s$/.exec(canonical);
  if (match === null) {
    throw new InvariantViolationError('Canonical MV2 notation parse failed.');
  }

  const largeRaw = match[1];
  const smallRaw = match[2];
  if (largeRaw === undefined || smallRaw === undefined) {
    throw new InvariantViolationError('Canonical MV2 notation parse captured undefined groups.');
  }

  return {
    largeCount: BigInt(largeRaw),
    smallCount: BigInt(smallRaw),
    canonical,
  };
}
