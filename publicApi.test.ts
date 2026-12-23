import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// XenCore as another repository gets it: the files npm installs from Git, with nothing built and none of
// XenCore's own dependencies, loaded through the names in package.json.
const rootDir = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(path.join(rootDir, 'package.json'), 'utf8')) as {
  exports: Record<string, string>;
  scripts: Record<string, string>;
  dependencies?: Record<string, string>;
};
const run = (command: string, args: string[], cwd: string): string => execFileSync(command, args, { cwd, encoding: 'utf8', stdio: 'pipe' });

describe('XenCore as a package', () => {
  let app = '';
  beforeAll(() => {
    app = mkdtempSync(path.join(tmpdir(), 'xencore-package-'));
    const [packed] = JSON.parse(run('npm', ['pack', '--json', '--ignore-scripts', '--pack-destination', app], rootDir)) as { filename: string }[];
    const installed = path.join(app, 'node_modules/xencore');
    mkdirSync(installed, { recursive: true });
    run('tar', ['-xzf', path.join(app, packed!.filename), '-C', installed, '--strip-components=1'], app);
  }, 30_000);
  afterAll(() => rmSync(app, { recursive: true, force: true }));
  const inApp = (code: string): unknown => JSON.parse(run('node', ['--input-type=module', '-e', code], app));

  it('has one entry point per subject', () => {
    expect(Object.keys(pkg.exports)).toEqual(['.', './music', './rhythm', './transport', './project', './samples/*']);
    expect(pkg.dependencies).toBeUndefined();
  });

  it('works from the committed files, and they share one copy of the mathematics', () => {
    expect(
      inApp(`
        import * as math from 'xencore';
        import * as music from 'xencore/music';
        import * as rhythm from 'xencore/rhythm';
        import { createXenTransport } from 'xencore/transport';
        import { createPitchDocument, encodePitchDocument, decodePitchDocument } from 'xencore/project';
        import { readFileSync } from 'node:fs';
        const event = music.createSecondsEvent({ id: 'a', start: 0, duration: 1, amplitude: 0.1, pitchCurve: [{ offsetSeconds: 0, pitch: math.hzToPitch(440) }] });
        const project = music.createPitchContourProject({ events: [event], tempoMap: rhythm.createConstantTempoMap(120) });
        const saved = encodePitchDocument(createPitchDocument({ project }));
        const sample = readFileSync(new URL(import.meta.resolve('xencore/samples/08-symbolic-anchors.json')), 'utf8');
        console.log(JSON.stringify([math.ratioToCents(2), typeof createXenTransport,
          encodePitchDocument(decodePitchDocument(saved)) === saved, encodePitchDocument(decodePitchDocument(sample)) === sample]));`)
    ).toEqual([1200, 'function', true, true]);
  });

  it('keeps everything else private, and leaves tests out', () => {
    for (const inside of ['xencore/packages/xen-project/pitch-document.mjs', 'xencore/project/pitch-document.mjs', 'xencore/src/index.ts'])
      expect(() => inApp(`import(${JSON.stringify(inside)}).then(() => console.log('1'))`), inside).toThrow(/ERR_PACKAGE_PATH_NOT_EXPORTED/);
    expect(run('find', ['node_modules/xencore', '-name', '*.test.*'], app)).toBe('');
  });

  it('installs without building: npm would first install every development tool', () => {
    for (const script of ['build', 'prepare', 'prepack', 'preinstall', 'install', 'postinstall'])
      expect(pkg.scripts[script], script).toBeUndefined();
  });
});
