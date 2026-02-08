import type { ApproxRatio } from '../core/types';

const CENTS_NUMERIC_PATTERN = /^[+-]?\d+(?:\.\d+)?$/;

export function parseCents(input: string): import('../core/types').ApproxRatio {
  const trimmed = input.trim();

  if (!trimmed.endsWith('c')) {
    throw new Error('Invalid cents notation');
  }

  const numericPart = trimmed.slice(0, -1);

  if (!CENTS_NUMERIC_PATTERN.test(numericPart)) {
    throw new Error('Invalid cents notation');
  }

  const result: ApproxRatio = {
    kind: 'ApproxRatio',
    value: numericPart,
    meta: {
      source: 'cents',
      original: trimmed,
    },
  };

  return result;
}
