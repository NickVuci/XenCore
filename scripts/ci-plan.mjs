import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const units = ['core', 'rhythm', 'audio', 'music', 'transport', 'workstation'];
const comprehensive = [...units, 'workstation-browser', 'xensound', 'reproducibility', 'b04', 'measurements'];
const documentation = /^(?:[^/]+\.md|LICENSE|(?:docs|packages|apps)\/.*\.md|\.github\/copilot-instructions\.md)$/;
const style = /^(?:apps\/workstation\/|packages\/xen-audio\/lab\/|public\/).*\.css$/;
const workstationUi = /^apps\/workstation\/(?:index\.html|(?:navigator|viewport|tooltips|tempo-editor|event-identity-editor|tonal-editor|transform-editor|sound-controls|tuning-rail)\.mjs|evaluation\/ui\.mjs|tests\/[^/]+\.test\.mjs)$/;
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
    return { level: 3, suites: [...comprehensive, 'candidate'], reason: 'Release candidate' };
  }
  if (mode === 'full' || !paths?.length) {
    return { level: 3, suites: comprehensive, reason: mode === 'full' ? 'Comprehensive run requested' : 'Change list unavailable or empty' };
  }

  let level = 0;
  const suites = new Set();
  for (const path of paths) {
    if (documentation.test(path)) continue;
    if (style.test(path)) {
      level = Math.max(level, 1);
      if (path.startsWith('apps/workstation/')) suites.add('portable-build');
      if (path.startsWith('packages/xen-audio/lab/')) suites.add('lab-build');
      continue;
    }

    level = Math.max(level, 2);
    if (coreTest.test(path)) {
      suites.add('core');
      continue;
    }
    if (path === 'apps/workstation/selection.mjs') {
      suites.add('workstation').add('workstation-browser').add('music-render');
      continue;
    }
    if (workstationUi.test(path)) {
      suites.add('workstation').add('workstation-browser');
      continue;
    }
    if (/^packages\/xen-audio\/lab\/(?:lab|studio)\.(?:html|mjs)$/.test(path)) {
      suites.add('audio').add('xensound');
      continue;
    }
    const packageTest = /^packages\/xen-(rhythm|audio|music|transport)\/tests\/[^/]+\.test\.mjs$/.exec(path);
    if (packageTest) {
      const name = packageTest[1];
      suites.add(name);
      for (const consumer of dependents[name]) suites.add(consumer);
      continue;
    }
    return {
      level: 3,
      suites: comprehensive,
      reason: 'Shared, sensitive or unclassified paths require comprehensive regression',
    };
  }
  return { level, suites: [...suites].sort(), reason: 'Changed paths and their test dependencies' };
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
  const { level, suites, reason } = selection;
  appendFileSync(process.env.GITHUB_OUTPUT, `level=${level}\nsuites=${JSON.stringify(suites)}\n`);
  const summary = [
    '### Verification plan',
    '',
    `- Level ${level} · ${reason}`,
    `- Changed paths compared · ${count ?? 'not used'}`,
    `- Selected suites · ${suites.join(', ') || 'none'}`,
    '',
  ].join('\n');
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  console.log(summary);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
