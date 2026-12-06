# Branches

Updated 2026-12-05 by [B.04.3](B04_3_REPOSITORY_RECONCILIATION.md), which audited and classified every branch. The full per-branch record, with head SHAs, is [BRANCH_MANIFEST.tsv](BRANCH_MANIFEST.tsv).

## Live branches

| Branch | Role |
|---|---|
| `master` | Default branch. Authoritative B.01–B.04 MVP: math core, Xen Music, Xen Audio, Xen Transport, Xen Rhythm, tonal references, workstation, Pages deployment. |
| `feature/xen-sound` | B.05 XenSound: instruments, sound lab and verification in `packages/xen-audio`. Active. **Next to merge**, through [#7](https://github.com/NickVuci/XenCore/pull/7); see the [integration plan](B04_3_REPOSITORY_RECONCILIATION.md#8-pre-xensound-compatibility-and-integration-plan). |
| `phase-8a-temperament` | Retained. Holds unique post-MVP work that master lacks: temperament catalog, Weil–Euclidean / CWE / least-squares tunings, HNF, patent vals and ET joins, and monzo/val notation. It passes 223/223 tests at its tip. Port it deliberately onto the B.03.2d API; never merge it as-is. See the [inventory](B04_3_REPOSITORY_RECONCILIATION.md#4-unique-historical-functionality-inventory). |

Task branches are temporary. Delete them after their changes are merged.

## Retired branches

On 2026-12-05 the owner approved the B.04.3 cleanup and ran it. **63 branches were deleted**:

- the 50 milestone, RC and merge branches whose history is in master
- the 6 divergent milestone branches and their 6 `archive/*` copies (all reconciled)
- the duplicate `claude/friendly-shannon-xni1sc`

Each one is preserved as an immutable annotated tag `history/<branch>`. There are 58 tags: `archive/<x>` and `<x>` share one tag, and `phase-8a-temperament` has a safety tag. Every tag was verified on origin against [BRANCH_MANIFEST.tsv](BRANCH_MANIFEST.tsv). See the [execution record](B04_3_REPOSITORY_RECONCILIATION.md#54-execution-record).

To restore a retired branch:

```sh
git push origin history/<branch>^{commit}:refs/heads/<branch>
```

You can also use the head SHA from the manifest in place of `history/<branch>^{commit}`.

## Policy

- Follow the [development and CI policy](DEVELOPMENT_AND_CI_POLICY.md). The repository owner may push Level 0 and Level 1 changes directly when permitted by the owner bypass. Use a short-lived branch and a pull request for Level 2. Level 3 additionally requires comprehensive regression and independent review.
- Delete a branch once it has merged. Use an immutable `history/<branch>` tag, not a parked branch, when a retired tip needs a named reference.
- Keep a branch with unmerged unique work only with a written justification here.
- Never force-push or rewrite published history.

## History

On 2026-12-05 the MVP merged through [#5](https://github.com/NickVuci/XenCore/pull/5). The B.04.1 closure then kept the six divergent branches as `archive/*` branches, because that session could not push tags. B.04.3 replaces those archives with `history/*` tags.
