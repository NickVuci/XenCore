import { KeyboardMap } from './keyboard';
export interface ExportTunSpec {}
/** AnaMark absolute cents from MIDI 0. Include the legacy rounded table. */
export function exportTun(map: KeyboardMap) {
  const notes = (digits: number) =>
    map.midiCents.map((c, i) => 'note ' + i + ' = ' + c.toFixed(digits));
  return [
    '[Scale Begin]',
    'Format = "AnaMark-TUN"',
    'FormatVersion = 200',
    'FormatSpecs = "http://www.mark-henning.de/eternity/tuningspecs.html"',
    '',
    '[Tuning]',
    ...notes(0),
    '',
    '[Exact Tuning]',
    'BaseFreq = 8.175798915643707',
    ...notes(10),
    '',
    '[Scale End]',
    '',
  ].join('\r\n');
}
