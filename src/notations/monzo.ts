// Monzo, val and mapping notation (Keenan & Blumeyer bracket style):
//   monzo [-4 4 -1⟩, val ⟨12 19 28], mapping [⟨1 1 0] ⟨0 1 4]}.
// Parsing also accepts ASCII brackets (< and >) and commas between entries.
// Types are imported structurally so this notation layer does not depend on temperament code.
import type { PrimeBasis } from '../basis/basis';
import { InvariantViolationError } from '../core/errors';
import { createVal, createMapping } from '../temperament/algebra';
import { createMonzo } from '../ji/types';
import type { Monzo } from '../ji/types';

export interface NotationMonzoSpec {}

const join = (values: readonly bigint[]) => values.map((value) => value.toString()).join(' ');

export function formatMonzo(monzo: { exponents: readonly bigint[] }): string {
  return `[${join(monzo.exponents)}⟩`;
}

export function formatVal(val: { entries: readonly bigint[] }): string {
  return `⟨${join(val.entries)}]`;
}

export function formatMapping(
  mapping: { rows: readonly (readonly bigint[])[] } | { matrix: readonly (readonly bigint[])[] }
): string {
  return `[${('matrix' in mapping ? mapping.matrix : mapping.rows).map((row) => `⟨${join(row)}]`).join(' ')}}`;
}

function parseEntries(
  text: string,
  open: RegExp,
  close: RegExp,
  kind: string,
  basis: PrimeBasis
): bigint[] {
  if (text.length > 4096) throw new InvariantViolationError('Vector notation length exceeded.');
  const trimmed = text.trim();
  if (!open.test(trimmed) || !close.test(trimmed)) {
    throw new InvariantViolationError(`Not a ${kind}: "${text}".`);
  }
  const inner = trimmed.replace(open, '').replace(close, '').trim();
  const tokens = inner.length === 0 ? [] : inner.split(/[\s,]+/);
  if (tokens.some((token) => !/^[+-]?\d{1,39}$/.test(token))) {
    throw new InvariantViolationError(`A ${kind} holds whole numbers only: "${text}".`);
  }
  if (tokens.length !== basis.primes.length) {
    throw new InvariantViolationError(
      `A ${kind} on this basis needs ${basis.primes.length} entries; got ${tokens.length}.`
    );
  }
  return tokens.map((token) => BigInt(token));
}

export function parseMonzo(text: string, basis: PrimeBasis): Monzo {
  return createMonzo(basis, parseEntries(text, /^\[/, /[⟩>]$/, 'monzo', basis));
}

export function parseVal(text: string, basis: PrimeBasis) {
  return createVal(basis, parseEntries(text, /^[⟨<]/, /\]$/, 'val', basis));
}
export function parseMapping(text: string, basis: PrimeBasis) {
  const s = text.trim();
  if (s.length > 65536 || !/^\[(?:\s*[⟨<][^\]]+\])+\s*\}$/.test(s))
    throw new InvariantViolationError('Expected a bracketed mapping.');
  const rows = s.match(/[⟨<][^\]]+\]/g)!;
  if (rows.length > 16) throw new InvariantViolationError('Mapping row limit exceeded.');
  return createMapping(
    basis,
    rows.map((row) => parseVal(row, basis).entries)
  );
}
