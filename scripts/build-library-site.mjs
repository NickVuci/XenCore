// Publish the browser libraries that applets import, under dist/pages/lib/:
//   xen-tune-core.browser.js  XenCore math (from npm run build:web)
//   xensound.browser.js       XenSound, bundled from the pinned integration copy with this XenCore's math
//   version.json              the XenCore commit and XenSound pin these files were built from
// Run after `npm run integrate` and `npm run build:web`. Pages serves them at
// https://nickvuci.github.io/XenCore/lib/.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'dist/pages/lib');
const math = resolve(root, 'public/xen-tune-core.browser.js');
const audio = resolve(root, 'packages/xen-audio/index.mjs');

if (!existsSync(math)) throw new Error('Run npm run build:web first: public/xen-tune-core.browser.js is missing');
if (!existsSync(audio)) throw new Error('Run npm run integrate first: packages/xen-audio is missing');
mkdirSync(out, { recursive: true });

copyFileSync(math, resolve(out, 'xen-tune-core.browser.js'));

// Same public surface as XenSound's own index.mjs.
await build({
  stdin: {
    contents: [
      "export * from './packages/xen-audio/index.mjs';",
      "export * as instruments from './packages/xen-audio/sound/index.mjs';",
      "export * as synthesis from './packages/xen-audio/xensound/index.mjs';",
    ].join('\n'),
    resolveDir: root,
    sourcefile: 'xensound-entry.mjs',
  },
  bundle: true,
  format: 'esm',
  platform: 'browser',
  outfile: resolve(out, 'xensound.browser.js'),
  logLevel: 'warning',
});

const pins = JSON.parse(readFileSync(resolve(root, 'integration/package.json'), 'utf8')).devDependencies;
const commitOf = url => (/(?:#|\/tar\.gz\/)([0-9a-f]{40})$/.exec(url ?? '') ?? [])[1] ?? null;
const version = {
  xencore: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
  xensound: commitOf(pins['@nickvuci/xensound']),
};
writeFileSync(resolve(out, 'version.json'), JSON.stringify(version, null, 2) + '\n');
writeFileSync(resolve(out, 'version.txt'), version.xencore + '\n');

// Both files must load as ES modules and expose their main entry points.
const core = await import(pathToFileURL(resolve(out, 'xen-tune-core.browser.js')));
const sound = await import(pathToFileURL(resolve(out, 'xensound.browser.js')));
for (const [name, ok] of [
  ['xen-tune-core exports', Object.keys(core).length > 0],
  ['xensound createXenAudioEngine', typeof sound.createXenAudioEngine === 'function'],
  ['xensound instruments', typeof sound.instruments === 'object'],
  ['xensound synthesis', typeof sound.synthesis === 'object'],
]) if (!ok) throw new Error('Library bundle check failed: ' + name);

console.log('Published library bundles to dist/pages/lib', version);
