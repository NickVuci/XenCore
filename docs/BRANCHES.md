# Branches

Updated 2026-12-05, when the B.04 MVP merged to master.

## Live branches

| Branch | Role |
|---|---|
| `master` | Default branch. B.01–B.04 MVP: math core, Xen Music, Xen Audio, Xen Transport, Xen Rhythm, tonal references and the workstation. |
| `feature/xen-sound` | B.05 XenSound: instruments, sound lab and verification in `packages/xen-audio`. **Next to merge**, through a pull request into `master`. It forked from the B.04.1 line at 4fcbdf8. |
| `phase-8a-temperament` | Older catalog, approximate-tuning (Weil–Euclidean, prime least squares), integer matrix and monzo/val notation work that master does not contain. Kept for a deliberate post-MVP reconciliation with the B.03.2d temperament API. Do not merge it blindly. |

## Retired branches

Each milestone branch from `b01-2-continuous-pitch` to `b03-6f-exact-transformations` was a stacked step whose content master now holds. The 48 branches that were plain ancestors of the MVP are retired. Their history is master's history.

Six branches had commits that were not on the stack. Those commits held only content the MVP already contains, in reapplied or equivalent form (see [B.04.1 branch reconciliation](B04_1_RELEASE_CANDIDATE_AUDIT.md#divergent-branch-reconciliation)). Each is kept as a branch under `archive/`, at its original tip:

| Archive branch | Content |
|---|---|
| `archive/b02-2-rhythm-reference-grids` | Touch export hardening, reapplied in B.02.3 |
| `archive/b03-5a-pitch-identity` | B.03.5a acceptance record |
| `archive/b03-5c-reference-transactions` | B.03.5c acceptance record |
| `archive/b03-5d1-symbolic-persistence` | B.03.5d.1 acceptance record |
| `archive/b03-6d-tonal-references` | B.03.6d acceptance record |
| `archive/b03-6e-event-identity` | B.03.6e acceptance record |

Also retired:

- `claude/gifted-thompson-kif4ek`: the B.04 release candidate, merged.
- `release/b04-mvp`: the merge branch for [#5](https://github.com/NickVuci/XenCore/pull/5).
- `claude/friendly-shannon-xni1sc`: same tip as `feature/xen-sound`.

**Deleting the retired branches is the owner's step.** The automated session that did the merge could push branches but was not allowed to delete refs or push tags, which is why the archives are branches, not tags. Every retired branch was checked as merged into master, archived at the same tip, or a duplicate. To delete them:

```sh
git push origin --delete \
  b01-2-continuous-pitch \
  b01-3-audio-foundation \
  b01-4-musical-data-model \
  b01-5-freeform-canvas \
  b01-6-root-period \
  b01-7-integration-release \
  b01-8a-transport-audio \
  b01-8b-editing-integrity \
  b01-8c-canvas-precision \
  b01-8d-stable-release \
  b01-9a-selection-workflow \
  b01-9b-layout-navigation \
  b01-9c-d-ux-organization \
  b01-9e-usability-refinement \
  b02-1-xen-rhythm-foundation \
  b02-2-rhythm-reference-grids \
  b02-3-tempo-mapping \
  b02-4-musical-event-integration \
  b02-5-rhythmic-editing-scheduling \
  b02-6a-concurrent-reference-structures \
  b02-6b-phase-alignment \
  b02-6c-rhythmic-patterns \
  b02-6d-selective-editing-scheduling \
  b02-6e-workstation-integration \
  b02-7-integrated-rhythm \
  b03-1-pitch-domain-audit \
  b03-2a-symbolic-interval-algebra \
  b03-2b-tuning-reference-models \
  b03-2c-interval-divisions \
  b03-2d-temperament-mapping \
  b03-3a-generalized-scales \
  b03-3b-scale-analysis \
  b03-3c-mos-realization \
  b03-4a-pitch-reference-collection \
  b03-4b-pitch-projection \
  b03-4c-canonical-pitch-editing \
  b03-4d-workstation-pitch-adapter \
  b03-5a-pitch-identity \
  b03-5b-anchored-contours \
  b03-5c-reference-transactions \
  b03-5d-persistence-proposal \
  b03-5d1-symbolic-persistence \
  b03-5d2-musical-persistence \
  b03-5d3-atomic-recovery \
  b03-5d4-persistence-audit \
  b03-5e-integrated-audit \
  b03-6-workstation-proposal \
  b03-6a-native-coordinator \
  b03-6b-canvas-migration \
  b03-6c-file-recovery \
  b03-6d-tonal-references \
  b03-6e-event-identity \
  b03-6f-exact-transformations \
  claude/friendly-shannon-xni1sc \
  claude/gifted-thompson-kif4ek \
  release/b04-mvp
```

To restore an archived branch: `git push origin archive/<name>:refs/heads/<name>`. For any other retired branch, create it from its milestone commit in master's history.

## Policy

- Work on short-lived branches off `master` and merge through pull requests with green CI.
- Delete a branch once it has merged.
- Keep a branch with unmerged unique work until it is reconciled or deliberately archived under `archive/`.
