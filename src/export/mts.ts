import { KeyboardMap, midiByte } from './keyboard';
import { InvariantViolationError } from '../core/errors';
export interface ExportMtsSpec {
  device?: number;
  program?: number;
  name?: string;
  outOfRange?: 'reject' | 'unchanged';
}
/** MIDI Tuning Standard non-real-time bulk tuning dump, sub-ID 08 01.
 * 7f 7f 7f means leave this key unchanged, never a clamped pitch. */
export function exportMts(
  map: KeyboardMap,
  { device = 127, program = 0, name = 'XenCore', outOfRange = 'reject' }: ExportMtsSpec = {}
) {
  const bytes = [0xf0, 0x7e, midiByte(device), 8, 1, midiByte(program)];
  for (const char of name
    .replace(/[^ -~]/g, '?')
    .slice(0, 16)
    .padEnd(16))
    bytes.push(char.charCodeAt(0));
  const unchanged: number[] = [];
  if (map.midiCents.length !== 128) throw new InvariantViolationError('Expected 128 MIDI notes.');
  map.midiCents.forEach((c, key) => {
    const code = Math.round((c * 16384) / 100);
    if (!Number.isSafeInteger(code) || code < 0 || code >= 0x1fffff) {
      if (outOfRange !== 'unchanged')
        throw new InvariantViolationError('Pitch outside MIDI tuning range at key ' + key);
      unchanged.push(key);
      bytes.push(127, 127, 127);
    } else bytes.push(code >> 14, (code >> 7) & 127, code & 127);
  });
  bytes.push(bytes.slice(1).reduce((a, x) => a ^ x, 0) & 127, 0xf7);
  return { bytes: Uint8Array.from(bytes), unchanged };
}
