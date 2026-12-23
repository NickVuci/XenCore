// Everything XenCore exports, by name. Lessons, applets, XenSound and XenStudio all load these modules,
// and a merge publishes them, so a name can't appear, vanish or change by accident. When the change is
// intended, update api-surface.json in the same pull request:
//   node packages/xen-math/tests/api-surface.test.mjs --write
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const list = new URL('./api-surface.json', import.meta.url);
const packages = {math: 'xen-math', music: 'xen-music', rhythm: 'xen-rhythm', transport: 'xen-transport',
  project: 'xen-project'};
const actual = {};
for (const [name, folder] of Object.entries(packages))
  actual[name] = Object.keys(await import(new URL('../../' + folder + '/index.mjs', import.meta.url))).sort();

if (process.argv.includes('--write')) {
  writeFileSync(list, JSON.stringify(actual, null, 1) + '\n');
  console.log('Wrote ' + fileURLToPath(list));
} else for (const name of Object.keys(packages)) test(name + ' exports exactly the names in api-surface.json', () => {
  const expected = JSON.parse(readFileSync(list, 'utf8'))[name];
  assert.deepEqual({
    added: actual[name].filter(k => !expected.includes(k)),
    removed: expected.filter(k => !actual[name].includes(k)),
  }, {added: [], removed: []});
});
