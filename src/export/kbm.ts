import { KeyboardMap } from './keyboard';
export interface ExportKbmSpec {}
export function exportKbm(map: KeyboardMap) {
  const n = map.intervals.length;
  return [
    '! XenCore linear keyboard mapping',
    n,
    0,
    127,
    map.rootKey,
    map.rootKey,
    map.rootHz,
    n,
    '!',
    ...map.intervals.map((_, i) => i),
    '',
  ].join('\n');
}
