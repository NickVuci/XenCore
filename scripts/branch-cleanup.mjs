// B.04.3 owner branch cleanup. Reads docs/BRANCH_MANIFEST.tsv; never rewrites history or force-pushes.
//   node scripts/branch-cleanup.mjs           dry run: compare every manifest SHA with origin, change nothing
//   node scripts/branch-cleanup.mjs --tag     create and push annotated history/<branch> tags, then verify them on origin
//   node scripts/branch-cleanup.mjs --delete  delete the 'tag + delete' branches, only if every tag verifies on origin
//                                             and every branch still points at its manifest SHA
// Restore any retired branch: git push origin <head_sha>:refs/heads/<branch>   (SHA from the manifest or tag)
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const remote = process.env.XEN_REMOTE ?? 'origin';
const mode = process.argv[2] ?? '--dry-run';
if (!['--dry-run', '--tag', '--delete'].includes(mode) || process.argv.length > 3)
  throw Error('Usage: node scripts/branch-cleanup.mjs [--dry-run|--tag|--delete]');

function git(args, {allowFail = false} = {}) {
  const r = spawnSync('git', args, {cwd: root, encoding: 'utf8'});
  if (r.error) throw r.error;
  if (r.status !== 0 && !allowFail) throw Error('git ' + args.join(' ') + ' failed:\n' + r.stderr);
  return r.status === 0 ? r.stdout.trim() : null;
}

const rows = readFileSync(new URL('../docs/BRANCH_MANIFEST.tsv', import.meta.url), 'utf8')
  .trim().split('\n').slice(1).map(line => {
    const [branch, sha, , , classification, action] = line.split('\t');
    if (!/^[0-9a-f]{40}$/.test(sha)) throw Error('Bad SHA for ' + branch);
    return {branch, sha, classification, action, tag: 'history/' + branch.replace(/^archive\//, '')};
  });
const tagged = rows.filter(r => r.action === 'tag + delete' || r.action === 'retain + safety tag');
const doomed = rows.filter(r => r.action === 'tag + delete');

// One tag per SHA and name: an archive/<x> branch and its original <x> share history/<x>.
const tags = new Map();
for (const r of tagged) {
  const prior = tags.get(r.tag);
  if (prior && prior.sha !== r.sha) throw Error(r.tag + ' would name two different commits.');
  tags.set(r.tag, {sha: r.sha, branches: [...(prior?.branches ?? []), r.branch]});
}

const remoteRefs = () => {
  const map = new Map();
  for (const line of (git(['ls-remote', remote]) ?? '').split('\n').filter(Boolean)) {
    const [sha, ref] = line.split('\t');
    map.set(ref, sha);
  }
  return map;
};
const tagCommit = (refs, tag) => refs.get('refs/tags/' + tag + '^{}') ?? refs.get('refs/tags/' + tag);

let refs = remoteRefs();
let problems = 0;
for (const r of doomed) {
  const live = refs.get('refs/heads/' + r.branch);
  if (live === undefined) console.log('already gone   ' + r.branch);
  else if (live !== r.sha) { problems++; console.log('MOVED          ' + r.branch + ' ' + live + ' != manifest ' + r.sha); }
}
console.log(doomed.length + ' branches proposed for deletion; ' + tags.size + ' archive tags; ' + problems + ' moved.');
if (problems) { console.error('A branch moved after the audit. Re-audit it before cleanup.'); process.exit(1); }
if (mode === '--dry-run') {
  for (const [tag, t] of tags) console.log((tagCommit(refs, tag) === t.sha ? 'tag ok         ' : 'tag missing    ') + tag + ' -> ' + t.sha);
  process.exit(0);
}

if (mode === '--tag') {
  git(['fetch', remote, '--no-tags']);
  for (const [tag, t] of tags) {
    if (git(['cat-file', '-e', t.sha + '^{commit}'], {allowFail: true}) === null) throw Error('Commit ' + t.sha + ' is not available locally; fetch it first.');
    const existing = git(['rev-parse', '--verify', '--quiet', 'refs/tags/' + tag + '^{commit}'], {allowFail: true});
    if (existing && existing !== t.sha) throw Error('Local tag ' + tag + ' points at ' + existing + ', not ' + t.sha);
    if (!existing) git(['tag', '-a', tag, t.sha, '-m',
      'B.04.3 archive of branch ' + t.branches.join(', ') + ' at ' + t.sha + '.\nRestore: git push origin ' + t.sha + ':refs/heads/<branch>']);
  }
  git(['push', remote, ...[...tags.keys()].map(tag => 'refs/tags/' + tag)]);
  refs = remoteRefs();
}

let unverified = 0;
for (const [tag, t] of tags) if (tagCommit(refs, tag) !== t.sha) { unverified++; console.log('UNVERIFIED     ' + tag); }
if (unverified) { console.error(unverified + ' archive tags do not resolve on ' + remote + '. Nothing deleted.'); process.exit(1); }
console.log('All ' + tags.size + ' archive tags resolve on ' + remote + ' to their manifest commits.');
if (mode === '--tag') process.exit(0);

const remaining = doomed.filter(r => refs.has('refs/heads/' + r.branch)).map(r => r.branch);
if (!remaining.length) { console.log('Nothing left to delete.'); process.exit(0); }
git(['push', remote, '--delete', ...remaining]);
refs = remoteRefs();
const left = remaining.filter(b => refs.has('refs/heads/' + b));
if (left.length) { console.error('Still present: ' + left.join(', ')); process.exit(1); }
console.log('Deleted ' + remaining.length + ' branches. Live: ' +
  [...refs.keys()].filter(k => k.startsWith('refs/heads/')).map(k => k.slice(11)).join(', '));
