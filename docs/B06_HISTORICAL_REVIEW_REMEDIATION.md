# B.06 historical Codex review remediation

Baseline: b9ed0bd1d34b200d9c8960332e1fe1001941b027. This is a defect-only correction, not final MVP or subjective acceptance.

| Finding | Disposition / regression |
| --- | --- |
| [CR-001](https://github.com/NickVuci/XenCore/pull/5#discussion_r4811106014) | Preserve native Space activation on focused buttons and disclosures; browser Save test. |
| [CR-002](https://github.com/NickVuci/XenCore/pull/7#discussion_r4811124771) | Previously corrected by e3706e0; existing held instrument budget test retained. |
| [CR-003](https://github.com/NickVuci/XenCore/pull/11#discussion_r4811460580) | Reconcile artifact integrity independently of the old branch: stage current distributables, generate manifest from staged files, download and verify the actual artifact. |
| [CR-004](https://github.com/NickVuci/XenCore/pull/14#discussion_r4813296221) | Isolate evaluation and open modal keyboard interactions; browser checks for Space, Delete and selected events. |
| [CR-005](https://github.com/NickVuci/XenCore/pull/14#discussion_r4813296229) | Theme-aware dialog colors; browser checks under light and dark media. |
| [CR-006](https://github.com/NickVuci/XenCore/pull/15#discussion_r4813611924) | Disable snapping when rail removal leaves no targets; preserve unrelated snap targets. |
| [CR-007](https://github.com/NickVuci/XenCore/pull/15#discussion_r4813611929) | Carry declared continuity for a rebuilt scale sharing the stable root and tuning identity; individual lost members remain non-retainable. |
| [CR-008](https://github.com/NickVuci/XenCore/pull/15#discussion_r4813611934) | Persist exact generator and requested chain bounds in existing member label; recover canonical generator from legacy unit powers. Ambiguous legacy chains require an explicit generator rather than silently using a preset. |

No persistence schema change. Existing member labels have a 256-character limit, so generators whose exact metadata exceeds it are explicitly rejected rather than saved inaccurately. Legacy period-reduced chains can only recover a canonical generator modulo the saved period, not an originally unstored period displacement. The current integrated Testing Centre is retained; PR #11 is not merged wholesale. The candidate integrity workflow supplements, rather than replaces, existing regression workflows. It does not authorize a final release or certify listening or physical devices.

Acceptance requires actual CI results for the remediation head and the downloaded artifact verification; this record alone is not evidence of execution.

Follow-up [PR #16 review finding](https://github.com/NickVuci/XenCore/pull/16#discussion_r4814572725): cache validated descriptions by immutable reference identity, with an identity-reuse and replacement regression for a 100-member generator chain. Exact metadata verification is no longer repeated per guide.
