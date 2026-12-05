# Branches

Updated 2026-12-05, when the B.04 MVP merged to master.

## Live branches

| Branch | Role |
|---|---|
| `master` | Default branch. B.01–B.04 MVP: math core, Xen Music, Xen Audio, Xen Transport, Xen Rhythm, tonal references and the workstation. |
| `feature/xen-sound` | B.05 XenSound: instruments, sound lab and verification in `packages/xen-audio`. **Next to merge**, through a pull request into `master`. It forked from the B.04.1 line at 4fcbdf8. |
| `phase-8a-temperament` | Older catalog, approximate-tuning (Weil–Euclidean, prime least squares), integer matrix and monzo/val notation work that master does not contain. Kept for a deliberate post-MVP reconciliation with the B.03.2d temperament API. Do not merge it blindly. |

## Retired branches

Each milestone branch from `b01-2-continuous-pitch` to `b03-6f-exact-transformations` was a stacked step whose content master now holds. The 48 branches that were plain ancestors of the MVP were deleted. Their history is master's history.

Six branches had commits that were not on the stack. Those commits held only content the MVP already contains, in reapplied or equivalent form (see [B.04.1 branch reconciliation](B04_1_RELEASE_CANDIDATE_AUDIT.md#divergent-branch-reconciliation)). Each is kept as a tag:

| Tag | Content |
|---|---|
| `archive/b02-2-rhythm-reference-grids` | Touch export hardening, reapplied in B.02.3 |
| `archive/b03-5a-pitch-identity` | B.03.5a acceptance record |
| `archive/b03-5c-reference-transactions` | B.03.5c acceptance record |
| `archive/b03-5d1-symbolic-persistence` | B.03.5d.1 acceptance record |
| `archive/b03-6d-tonal-references` | B.03.6d acceptance record |
| `archive/b03-6e-event-identity` | B.03.6e acceptance record |

Also deleted:

- `claude/gifted-thompson-kif4ek`: the B.04 release candidate, merged.
- `claude/friendly-shannon-xni1sc`: same tip as `feature/xen-sound`.

To restore a retired branch: `git branch <name> archive/<name>` for a tagged one; otherwise create it from the milestone commit in master's history.

## Policy

- Work on short-lived branches off `master` and merge through pull requests with green CI.
- Delete a branch once it has merged.
- Keep a branch with unmerged unique work until it is reconciled or deliberately archived as a tag.
