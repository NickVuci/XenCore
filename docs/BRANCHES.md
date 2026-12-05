# Branches

Updated 2026-12-05 by [B.04.3](B04_3_REPOSITORY_RECONCILIATION.md), which audited and classified every branch. The full per-branch record, with head SHAs, is [BRANCH_MANIFEST.tsv](BRANCH_MANIFEST.tsv).

## Live branches

| Branch | Role |
|---|---|
| `master` | Default branch. Authoritative B.01–B.04 MVP: math core, Xen Music, Xen Audio, Xen Transport, Xen Rhythm, tonal references, workstation, Pages deployment. |
| `feature/xen-sound` | B.05 XenSound: instruments, sound lab and verification in `packages/xen-audio`. Active. **Next to merge**, through [#7](https://github.com/NickVuci/XenCore/pull/7); see the [integration plan](B04_3_REPOSITORY_RECONCILIATION.md#8-pre-xensound-compatibility-and-integration-plan). |
| `phase-8a-temperament` | Retained. Holds unique post-MVP work that master lacks: temperament catalog, Weil–Euclidean / CWE / least-squares tunings, HNF, patent vals and ET joins, and monzo/val notation. It passes 223/223 tests at its tip. Port it deliberately onto the B.03.2d API; never merge it as-is. See the [inventory](B04_3_REPOSITORY_RECONCILIATION.md#4-unique-historical-functionality-inventory). |

Task branches (`claude/*`) are temporary. Each one is deleted once its pull request merges.

## Retirement (pending owner approval)

B.04.3 proposes retiring **63 branches**. They are the 50 milestone, RC and merge branches whose history is in master, the 6 divergent milestone branches and their 6 `archive/*` copies (all reconciled), and the duplicate `claude/friendly-shannon-xni1sc`. Before anything is deleted, each one is preserved as an immutable annotated tag `history/<branch>` (58 tags; an `archive/<x>` branch and its original `<x>` share one tag). Run the script from an up-to-date clone:

```sh
node scripts/branch-cleanup.mjs            # dry run
node scripts/branch-cleanup.mjs --tag      # push and verify the history/* tags
node scripts/branch-cleanup.mjs --delete   # delete only once every tag verifies and no branch has moved
```

To restore a retired branch: `git push origin <head_sha>:refs/heads/<branch>`, with `<head_sha>` from the manifest or the `history/<branch>` tag.

Automated sessions cannot push tags or delete refs, so this step is the owner's.

## Policy

- Work on short-lived branches off `master` and merge through pull requests with green CI.
- Delete a branch once it has merged. Use an immutable `history/<branch>` tag, not a parked branch, when a retired tip needs a named reference.
- Keep a branch with unmerged unique work only with a written justification here.
- Never force-push or rewrite published history.

## History

On 2026-12-05 the MVP merged through [#5](https://github.com/NickVuci/XenCore/pull/5). The B.04.1 closure then kept the six divergent branches as `archive/*` branches, because that session could not push tags. B.04.3 replaces those archives with `history/*` tags.
