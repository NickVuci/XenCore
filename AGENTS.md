# XenCore development instructions

Edit math and musical logic here, the editor in [XenStudio](https://github.com/NickVuci/XenStudio) and the engine in [XenSound](https://github.com/NickVuci/XenSound). Run `npm run integrate` after `npm ci` before cross-repository music, audio, workstation or release checks. The staged application and engine are generated dependencies.

Read [the development and CI policy](docs/DEVELOPMENT_AND_CI_POLICY.md) and use the [documentation index](docs/README.md) to find current specifications and historical evidence.

- For owner-requested routine edits, including piano-roll UI and bounded functionality, commit directly to master. Review the diff and use focused checks when useful. Do not wait for CI, require a PR or request another approval for routine work. Respect any explicit request for a branch or review.
- Use reviewed PRs for architectural changes unless the owner directs otherwise. Reserve full verification for requested checks and release milestones. Pages publishes independently of CI.
- Keep local verification targeted. Run the specific unit and browser commands for the area you changed (for example `node --test apps/workstation/tests/navigator.test.mjs`) and leave cross-suite regression to CI. Do not run `npm run verify` or the full browser suite for a Level 0–2 change. When a browser script is needed locally, set `XEN_BROWSERS=chromium`; Firefox and WebKit run in CI's full and release-candidate scopes.
- Preserve [mathematical exactness](docs/EXACTNESS.md), [determinism](docs/DETERMINISM.md), test assertions and acceptance criteria. Persistence schema changes require explicit owner approval. Keep published history intact.
- Reserve full MVP acceptance for release milestones, material architectural changes and regressions that reopen accepted behavior. Reuse historical evidence where it still applies. Physical-device and listening acceptance require their own observations.
- Report the verification that actually ran and the outcomes. Keep skipped, blocked and failed checks visible.
