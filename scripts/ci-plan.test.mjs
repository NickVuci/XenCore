import assert from 'node:assert/strict';
import { test } from 'node:test';
import { select } from './ci-plan.mjs';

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

test('documentation evidence, leaf workstation modules and lab files select targeted checks', () => {
  assert.equal(select({ paths: ['docs/b07/baseline/rail.png', 'docs/b07/after/metrics.json', 'docs/BRANCH_MANIFEST.tsv'] }).level, 0);
  assert.deepEqual(select({ paths: ['docs/xensound/b05-xensound-cost-ci-webkit.json'] }).suites, ['audio']);
  for (const path of [
    'apps/workstation/rhythm-tempo.mjs', 'apps/workstation/rhythm-editing-model.mjs', 'apps/workstation/native-canvas-edit.mjs',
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
