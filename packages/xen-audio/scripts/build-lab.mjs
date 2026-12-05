// Builds the XenSound lab as one portable HTML file (dist/xensound-lab/index.html): no server needed.
import {build} from 'esbuild';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const root = fileURLToPath(new URL('../../../', import.meta.url));
const lab = new URL('../lab/', import.meta.url);
const out = new URL('../../../dist/xensound-lab/', import.meta.url);
const [html, css] = await Promise.all([readFile(new URL('index.html', lab), 'utf8'), readFile(new URL('lab.css', lab), 'utf8')]);
const result = await build({absWorkingDir: root, entryPoints: ['packages/xen-audio/lab/lab.mjs'], bundle: true, format: 'iife',
  platform: 'browser', target: ['es2022'], write: false, legalComments: 'inline', minify: false});
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
let page = html.replace('<link rel="stylesheet" href="./lab.css">', () => '<style>' + css + '</style>');
page = page.replace('<script type="module" src="./lab.mjs"></script>', () => '<script>' + script + '</script>');
if (page.includes('./lab.')) throw Error('Portable build left a relative reference.');
await mkdir(out, {recursive: true});
await writeFile(new URL('index.html', out), page);
console.log('Built dist/xensound-lab/index.html (' + Buffer.byteLength(page) + ' bytes).');
