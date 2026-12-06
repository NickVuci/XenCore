import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { select } from './ci-plan.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('documentation and presentation-only paths avoid application tests', () => {
  assert.equal(select({ paths: ['AGENTS.md', 'docs/B04_2_MANUAL_ACCEPTANCE.md'] }).level, 0);
  const style = select({ paths: ['docs/README.md', 'apps/workstation/style.css'] });
  assert.equal(style.level, 1);
  assert.deepEqual(style.suites, ['portable-build']);
});

test('functional changes select the test groups that exercise their dependencies', () => {
  assert.deepEqual(select({ paths: ['apps/workstation/navigator.mjs'] }).suites, [
    'workstation', 'workstation-browser',
  ]);
  assert.deepEqual(select({ paths: ['apps/workstation/selection.mjs'] }).suites, [
    'music-render', 'workstation', 'workstation-browser',
  ]);
  assert.deepEqual(select({ paths: ['packages/xen-rhythm/tests/tempo-map.test.mjs'] }).suites, [
    'music', 'rhythm', 'transport', 'workstation', 'workstation-browser',
  ]);
  assert.deepEqual(select({ paths: ['test/example.test.ts'] }).suites, ['core']);
});

test('high-risk and unknown paths override lower-risk changes', () => {
  for (const path of [
    'package-lock.json', 'packages/xen-transport/package.json', '.github/workflows/core-verification.yml',
    'src/index.ts', 'public/xen-tune-core.browser.js', 'packages/xen-rhythm/tempo-map.mjs',
    'packages/xen-audio/index.mjs', 'packages/xen-transport/index.mjs',
    'packages/xen-music/strict-json.mjs', 'apps/workstation/indexed-recovery-store.mjs',
    'apps/workstation/app.mjs', 'apps/workstation/tests/browser.mjs', 'new-module/config.json',
  ]) {
    const plan = select({ paths: ['apps/workstation/style.css', path] });
    assert.equal(plan.level, 3, path);
    assert.ok(plan.suites.includes('reproducibility'), path);
    assert.ok(!plan.suites.includes('candidate'), path);
  }
});

test('an unavailable diff and explicit full runs select comprehensive coverage', () => {
  for (const options of [{}, { paths: [] }, { mode: 'full', paths: ['README.md'] }]) {
    const plan = select(options);
    assert.equal(plan.level, 3);
    assert.ok(plan.suites.includes('b04'));
    assert.ok(plan.suites.includes('xensound'));
    assert.ok(!plan.suites.includes('candidate'));
  }
  assert.ok(select({ mode: 'release-candidate', paths: ['README.md'] }).suites.includes('candidate'));
});

test('routine regression leaves evidence and measurement jobs and extra engines to full runs', () => {
  const routine = select({ paths: ['apps/workstation/app.mjs'] });
  assert.equal(routine.level, 3);
  assert.deepEqual(routine.browsers, ['chromium']);
  for (const suite of ['workstation-browser', 'xensound', 'reproducibility']) assert.ok(routine.suites.includes(suite), suite);
  for (const suite of ['b04', 'measurements', 'candidate']) assert.ok(!routine.suites.includes(suite), suite);
  for (const options of [{}, { mode: 'full', paths: ['README.md'] }, { mode: 'release-candidate' }]) {
    const plan = select(options);
    assert.deepEqual(plan.browsers, ['chromium', 'firefox', 'webkit']);
    assert.ok(plan.suites.includes('b04') && plan.suites.includes('measurements'));
  }
  assert.deepEqual(select({ paths: ['apps/workstation/style.css'] }).browsers, ['chromium']);
});

test('evidence workflow and runner changes select their Level 3 suites', () => {
  for (const [path, suite] of [
    ['.github/workflows/xensound-baseline.yml', 'measurements'],
    ['.github/workflows/b04-release-evidence.yml', 'b04'],
    ['apps/workstation/tests/b04-chromium-probe.mjs', 'b04'],
  ]) {
    const plan = select({ paths: [path] });
    assert.equal(plan.level, 3, path);
    assert.ok(plan.suites.includes(suite), `${path} selects ${suite}`);
    assert.ok(plan.suites.includes('reproducibility'), path);
  }
});

test('documentation evidence, leaf workstation modules and lab files select targeted checks', () => {
  assert.equal(select({ paths: ['docs/b07/baseline/rail.png', 'docs/b07/after/metrics.json', 'docs/BRANCH_MANIFEST.tsv'] }).level, 0);
  assert.deepEqual(select({ paths: ['docs/xensound/b05-xensound-cost-ci-webkit.json'] }).suites, ['audio']);
  for (const path of [
    'apps/workstation/rhythm-tempo.mjs', 'apps/workstation/rhythm-editing-model.mjs',
    'apps/workstation/evaluation/report.mjs', 'apps/workstation/tests/rhythm-tempo-browser.mjs',
    'apps/workstation/tests/rhythm-rail-helpers.mjs',
  ]) {
    const plan = select({ paths: [path] });
    assert.equal(plan.level, 2, path);
    assert.deepEqual(plan.suites, ['workstation', 'workstation-browser'], path);
  }
  assert.deepEqual(select({ paths: ['packages/xen-audio/lab/index.html', 'packages/xen-audio/tests/studio.mjs'] }).suites, ['audio', 'xensound']);
  assert.deepEqual(select({ paths: ['packages/xen-audio/bench/xensound-cost.mjs'] }).suites, ['measurements']);
  for (const path of [
    'apps/workstation/rhythm-tempo-model.mjs', 'apps/workstation/sound-playback.mjs', 'apps/workstation/pitch-transform.mjs',
    'apps/workstation/evaluation/fixtures.mjs', 'apps/workstation/tests/generate-xensound-projects.mjs',
    'packages/xen-audio/xensound/mixer.mjs', 'docs/xensound/notes.txt.json/extra',
  ]) assert.equal(select({ paths: [path] }).level, path.startsWith('docs/') ? 0 : 3, path);
});

test('canvas bridge modules keep the model-to-audio integration that imports them', () => {
  for (const path of ['apps/workstation/canvas-host.mjs', 'apps/workstation/native-canvas-edit.mjs']) {
    const plan = select({ paths: [path] });
    assert.equal(plan.level, 2, path);
    assert.deepEqual(plan.suites, ['music-render', 'workstation', 'workstation-browser'], path);
  }
});

test('every Level 2 workstation module reached by the model-to-audio render selects that render', () => {
  // packages/xen-music/tests/render.mjs names the workstation modules it re-exports in a string, so the
  // walk starts from those names and follows static imports from there.
  const entry = readFileSync(resolve(root, 'packages/xen-music/tests/render.mjs'), 'utf8');
  const seen = new Set();
  const walk = file => {
    if (seen.has(file) || !existsSync(file)) return;
    seen.add(file);
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"](\.[^'"]+)['"]/g)) {
      walk(resolve(dirname(file), match[1]));
    }
  };
  for (const [name] of entry.matchAll(/apps\/workstation\/[A-Za-z0-9/_-]+\.mjs/g)) walk(resolve(root, name));
  const reached = [...seen].map(file => relative(root, file)).filter(path => path.startsWith('apps/workstation/'));
  assert.ok(reached.length > 10, 'the walk finds the workstation modules the render imports');
  for (const path of reached) {
    const plan = select({ paths: [path] });
    assert.ok(plan.level === 3 || plan.suites.includes('music-render'), path + ' reaches the render but selects ' + plan.suites);
  }
});

test('escalating to Level 3 keeps suites selected by other changed paths, in any order', () => {
  const shared = 'packages/xen-audio/xensound/mixer.mjs';
  const bench = 'packages/xen-audio/bench/xensound-cost.mjs';
  for (const paths of [[shared, bench], [bench, shared]]) {
    const plan = select({ paths });
    assert.equal(plan.level, 3);
    assert.ok(plan.suites.includes('measurements'), paths.join(' + '));
    for (const suite of ['workstation-browser', 'xensound', 'reproducibility']) assert.ok(plan.suites.includes(suite), suite);
    assert.ok(!plan.suites.includes('b04') && !plan.suites.includes('candidate'));
  }
  const withLab = select({ paths: ['apps/workstation/canvas-host.mjs', 'apps/workstation/app.mjs'] });
  assert.ok(withLab.suites.includes('music-render'), 'a shared path does not drop the canvas bridge integration');
});
