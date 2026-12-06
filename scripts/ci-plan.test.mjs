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
