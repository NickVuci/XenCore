import { InvariantViolationError } from '../../core/errors';
import { formatCanonicalMv2Notation } from './stepPattern';

export interface ScalesPatternCanonicalizeSpec {}

export interface Mv2StepCounts {
  largeCount: bigint;
  smallCount: bigint;
}

function parseNotationToken(
  token: string,
): {
  label: 'l' | 's';
  count: bigint;
} {
  const match = /^([+-]?\d+)([a-zA-Z])$/.exec(token);
  if (match === null) {
    throw new InvariantViolationError(
      'MV2 notation token must be an integer count followed by L or s.',
    );
  }

  const countRaw = match[1];
  const labelRaw = match[2];
  if (countRaw === undefined || labelRaw === undefined) {
    throw new InvariantViolationError('MV2 notation token parse failed.');
  }

  let count: bigint;
  try {
    count = BigInt(countRaw);
  } catch {
    throw new InvariantViolationError('MV2 notation count must be an integer.');
  }

  const lowered = labelRaw.toLowerCase();
  if (lowered !== 'l' && lowered !== 's') {
    throw new InvariantViolationError('MV2 notation supports only L and s labels.');
  }

  return {
    label: lowered,
    count,
  };
}

export function canonicalizeMv2StepCounts(input: Mv2StepCounts): Mv2StepCounts {
  if (input.largeCount < 0n || input.smallCount < 0n) {
    throw new InvariantViolationError('MV2 step counts must be >= 0.');
  }
  if (input.largeCount === 0n && input.smallCount === 0n) {
    throw new InvariantViolationError('MV2 step counts cannot both be zero.');
  }

  return {
    largeCount: input.largeCount,
    smallCount: input.smallCount,
  };
}

export function canonicalizeMv2NotationString(input: string): string {
  const tokens = input.trim().split(/\s+/).filter((token) => token.length > 0);
  if (tokens.length !== 2) {
    throw new InvariantViolationError('MV2 notation must contain exactly two tokens.');
  }

  let largeCount: bigint | null = null;
  let smallCount: bigint | null = null;

  for (const token of tokens) {
    const parsed = parseNotationToken(token);
    if (parsed.label === 'l') {
      if (largeCount !== null) {
        throw new InvariantViolationError('MV2 notation must include exactly one L token.');
      }
      largeCount = parsed.count;
    } else {
      if (smallCount !== null) {
        throw new InvariantViolationError('MV2 notation must include exactly one s token.');
      }
      smallCount = parsed.count;
    }
  }

  if (largeCount === null || smallCount === null) {
    throw new InvariantViolationError('MV2 notation must include both L and s tokens.');
  }

  const canonical = canonicalizeMv2StepCounts({
    largeCount,
    smallCount,
  });
  return formatCanonicalMv2Notation(canonical.largeCount, canonical.smallCount);
}
