// Builds what GitHub Pages serves at https://nickvuci.github.io/XenCore/, in dist/pages/:
//   lib/xen-tune-core.browser.js   the library, which lessons and applets load live
//   lib/version.json, version.txt  the commit it was built from
//   everything in site/            XenCore's own page, plus two addresses that forward: XenStudio
//                                  (workstation/) and XenSound's library (lib/xensound.browser.js)
import {execFileSync} from 'node:child_process';
import {copyFileSync, cpSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'dist/pages'), lib = resolve(out, 'lib');
const commit = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim();

rmSync(out, {recursive: true, force: true});
cpSync(resolve(root, 'site'), out, {recursive: true});
mkdirSync(lib, {recursive: true});
copyFileSync(resolve(root, 'public/xen-tune-core.browser.js'), resolve(lib, 'xen-tune-core.browser.js'));
writeFileSync(resolve(lib, 'version.json'), JSON.stringify({xencore: commit}, null, 2) + '\n');
writeFileSync(resolve(lib, 'version.txt'), commit + '\n');
// A Studio still open at its old address looks for this file every few seconds. A new value makes an
// idle one reload, and so move to its new address by itself.
writeFileSync(resolve(out, 'workstation/version.txt'), commit + '\n');
writeFileSync(resolve(out, '.nojekyll'), '');

const X = await import(pathToFileURL(resolve(lib, 'xen-tune-core.browser.js')));
if (X.ratioToCents(2) !== 1200) throw new Error('The library to publish does not load or gives a wrong octave.');
console.log('Built dist/pages (' + commit + ').');
