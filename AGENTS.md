# XenCore development instructions

Read [the development and CI policy](docs/DEVELOPMENT_AND_CI_POLICY.md) and use the [documentation index](docs/README.md) to find current specifications and historical evidence.

- Classify the actual diff at the highest applicable risk level. For Level 0, review the diff and check references. For Level 1, run lightweight build and lint checks and smoke-check the affected interface. These levels need no pull request when the repository owner is authorized to push directly.
- For Level 2, run the relevant tests and their integration dependencies. Use the selector and commands in the policy. For Level 3, use a development branch and a reviewed pull request with comprehensive automated regression. Start a full run when change impact exceeds the automatically selected scope.
- Preserve [mathematical exactness](docs/EXACTNESS.md), [determinism](docs/DETERMINISM.md), test assertions and acceptance criteria. Persistence schema changes require explicit owner approval. Keep published history intact.
- Reserve full MVP acceptance for release milestones, material architectural changes and regressions that reopen accepted behavior. Reuse historical evidence where it still applies. Physical-device and listening acceptance require their own observations.
- Report the verification that actually ran and the outcomes. Keep skipped, blocked and failed checks visible.
