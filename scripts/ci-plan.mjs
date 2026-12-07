import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const units = ['core', 'rhythm', 'audio', 'music', 'transport', 'workstation'];
// Routine Level 3 (a push or PR touching shared or sensitive paths) runs the
// gating regression suites. Evidence and measurement jobs (B.04 fixture matrix,
// XenSound cost measurements) run nightly, on manual full runs and on release
// candidates, together with the Firefox and WebKit browser engines.
const regression = [...units, 'workstation-browser', 'xensound', 'reproducibility'];
const comprehensive = [...regression, 'b04', 'measurements'];
const allBrowsers = ['chromium', 'firefox', 'webkit'];
const routineBrowsers = ['chromium'];
// Markdown anywhere, plus every docs/ file (evidence images and JSON) except the
// XenSound CI measurements that the xen-audio unit suite reads.
const documentation = /^(?:[^/]+\.md|LICENSE|(?:docs|packages|apps)\/.*\.md|\.github\/copilot-instructions\.md|docs\/(?!xensound\/[^/]+\.json$).+)$/;
const audioEvidence = /^docs\/xensound\/[^/]+\.json$/;
const style = /^(?:apps\/workstation\/|packages\/xen-audio\/lab\/|public\/).*\.css$/;
// Isolated editor, host and UI modules and their tests. Shared wiring (app.mjs),
// recovery and persistence, documents, sound playback, mathematical adapters,
// timing models, fixtures and the browser runner stay comprehensive.
const workstationUi = new RegExp('^apps/workstation/(?:index\\.html|(?:' + [
  'navigator', 'viewport', 'tooltips', 'tempo-editor', 'event-identity-editor', 'tonal-editor', 'transform-editor',
  'sound-controls', 'sound-editor', 'instrument-panel', 'instrument-library', 'tuning-rail', 'tuning-rail-model', 'rhythm-rail', 'rhythm-rail-model',
  'rhythm-references', 'rhythm-references-model', 'rhythm-lanes-model', 'rhythm-editing-model', 'rhythm-tempo', 'canvas-host',
  'native-canvas-edit', 'identity-target', 'midi-export', 'midi-panel', 'guides-panel', 'tracks-panel',
].join('|') + ')\\.mjs|evaluation/(?:ui|catalogue|report|diagnostics)\\.mjs|tests/(?:[^/]+\\.test|[^/]+-browser|rhythm-rail-helpers|midi-reader|reveal-helper)\\.mjs)$');
// Workstation modules that the model-to-audio render imports, directly or through
// another module (canvas-host.mjs re-exports commands built on native-canvas-edit.mjs).
// Their changes keep that integration coverage, as selection.mjs does.
const musicRenderModules = /^apps\/workstation\/(?:selection|canvas-host|native-canvas-edit)\.mjs$/;
const xensoundLab = /^packages\/xen-audio\/(?:lab\/[^/]+\.(?:html|mjs)|tests\/(?:lab|studio|render-instruments|render-xensound|render-hybrid|calibrate-hybrid)\.mjs|scripts\/build-lab\.mjs)$/;
const audioBench = /^packages\/xen-audio\/bench\/[^/]+\.mjs$/;
const routineEvidenceSuites = new Map([
  ['.github/workflows/xensound-baseline.yml', 'measurements'],
  ['.github/workflows/b04-release-evidence.yml', 'b04'],
  ['apps/workstation/tests/b04-chromium-probe.mjs', 'b04'],
]);
const coreTest = /^(?:(?:src|test)\/.*|[^/]+)\.test\.ts$/;

// These are the consumers of each targeted suite. Cross-package runtime changes
// outside the UI allowlist go through comprehensive regression.
const dependents = {
  rhythm: ['music', 'transport', 'workstation', 'workstation-browser'],
  audio: ['music', 'transport', 'workstation', 'audio-render', 'music-render', 'workstation-browser', 'xensound'],
  music: ['transport', 'workstation', 'music-render', 'workstation-browser'],
  transport: ['workstation', 'workstation-browser'],
};

export function select({ paths, mode = 'routine' }) {
  if (mode === 'release-candidate') {
    return { level: 3, suites: [...comprehensive, 'candidate'], browsers: allBrowsers, reason: 'Release candidate' };
  }
  if (mode === 'full' || !paths?.length) {
    return {
      level: 3,
      suites: comprehensive,
      browsers: allBrowsers,
      reason: mode === 'full' ? 'Comprehensive run requested' : 'Change list unavailable or empty',
    };
  }

  let level = 0;
  let escalated = false;
  const suites = new Set();
  for (const path of paths) {
    if (documentation.test(path)) continue;
    if (audioEvidence.test(path)) {
      level = Math.max(level, 2);
      suites.add('audio');
      continue;
    }
    if (style.test(path)) {
      level = Math.max(level, 1);
      if (path.startsWith('apps/workstation/')) suites.add('portable-build');
      if (path.startsWith('packages/xen-audio/lab/')) suites.add('lab-build');
      continue;
    }

    level = Math.max(level, 2);
    const evidenceSuite = routineEvidenceSuites.get(path);
    if (evidenceSuite) {
      suites.add(evidenceSuite);
      escalated = true;
      continue;
    }
    if (coreTest.test(path)) {
      suites.add('core');
      continue;
    }
    if (musicRenderModules.test(path)) {
      suites.add('workstation').add('workstation-browser').add('music-render');
      continue;
    }
    if (workstationUi.test(path)) {
      suites.add('workstation').add('workstation-browser');
      continue;
    }
    if (xensoundLab.test(path)) {
      suites.add('audio').add('xensound');
      continue;
    }
    if (audioBench.test(path)) {
      suites.add('measurements');
      continue;
    }
    const packageTest = /^packages\/xen-(rhythm|audio|music|transport)\/tests\/[^/]+\.test\.mjs$/.exec(path);
    if (packageTest) {
      const name = packageTest[1];
      suites.add(name);
      for (const consumer of dependents[name]) suites.add(consumer);
      continue;
    }
    // Shared, sensitive or unclassified path: escalate, but keep scanning so that suites
    // required by any other changed path (such as measurements) are not dropped.
    escalated = true;
  }
  if (escalated) {
    return {
      level: 3,
      suites: [...new Set([...regression, ...suites])].sort(),
      browsers: routineBrowsers,
      reason: 'Shared, sensitive or unclassified paths require regression across all suites',
    };
  }
  return { level, suites: [...suites].sort(), browsers: routineBrowsers, reason: 'Changed paths and their test dependencies' };
}

function git(...args) {
  const output = execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'] });
  return new TextDecoder('utf-8', { fatal: true }).decode(output);
}

function changedPaths(eventName, event) {
  const pullRequest = eventName === 'pull_request';
  const base = pullRequest ? event.pull_request.base.sha : event.before;
  const head = pullRequest ? event.pull_request.head.sha : event.after;
  if (![base, head].every(sha => /^[0-9a-f]{40}$/.test(sha) && !/^0+$/.test(sha))) {
    throw new Error('Missing comparison commit');
  }
  // A new PR uses its merge base. A push must be a fast-forward from a known
  // before SHA. --no-renames includes both sides of moves across risk boundaries.
  const start = git('merge-base', base, head).trim();
  if (!pullRequest && start !== base) throw new Error('Non-fast-forward push');
  return git('diff', '--no-renames', '--name-only', '-z', start, head, '--').split('\0').filter(Boolean);
}

function main() {
  const { GITHUB_EVENT_NAME: eventName, GITHUB_EVENT_PATH: eventPath, GITHUB_REF: ref } = process.env;
  const event = JSON.parse(readFileSync(eventPath, 'utf8'));
  let selection;
  let count;
  if (ref.startsWith('refs/tags/') || event.inputs?.mode === 'release-candidate') {
    selection = select({ mode: 'release-candidate' });
  } else if (
    ['schedule', 'workflow_dispatch', 'merge_group'].includes(eventName) ||
    (eventName === 'pull_request' && event.pull_request.labels?.some(label => label.name === 'ci:full'))
  ) {
    selection = select({ mode: 'full' });
  } else {
    let paths;
    try {
      paths = changedPaths(eventName, event);
    } catch {
      console.log('Git comparison unavailable. Selecting comprehensive regression.');
    }
    selection = select({ paths });
    count = paths?.length;
  }
  const { level, suites, browsers, reason } = selection;
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    `level=${level}\nsuites=${JSON.stringify(suites)}\nbrowsers=${JSON.stringify(browsers)}\n`,
  );
  const summary = [
    '### Verification plan',
    '',
    `- Level ${level} · ${reason}`,
    `- Changed paths compared · ${count ?? 'not used'}`,
    `- Selected suites · ${suites.join(', ') || 'none'}`,
    `- Browser engines · ${browsers.join(', ')}`,
    '',
  ].join('\n');
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  console.log(summary);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
