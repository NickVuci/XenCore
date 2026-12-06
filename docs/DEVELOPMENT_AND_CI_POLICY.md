# XenCore development and CI policy

`master` is the default branch. Apply the highest level that fits the entire diff, including its effects on dependent packages and accepted behavior.

| Level | Examples | Verification and delivery |
| --- | --- | --- |
| **0 · Trivial** | Documentation, ordinary comments, non-functional corrections | Inspect the diff and check references where relevant. The repository owner may push directly. Application tests are unnecessary. |
| **1 · Minor** | Cosmetic styling, copy and labels, icons, presentation-only adjustments | Run lightweight build and lint checks and smoke-check the affected interface for rendering and interaction. The repository owner may push directly after verification. |
| **2 · Functional** | Isolated editor or UI behavior, bounded changes to a package's tests or a leaf component | Test the affected behavior and integration with its dependencies. Use a short-lived branch and PR through the standard GitHub merge flow. |
| **3 · Architectural** | Shared infrastructure, dependencies, mathematical semantics, persistence, audio scheduling, transport, CI or changes crossing component boundaries | Use a development branch, open a PR, require independent review and pass comprehensive automated regression on the candidate. Reopen full MVP acceptance for material architecture changes and regressions that invalidate accepted behavior. |

GitHub Actions applies a conservative path-based minimum. A cosmetic label or comment embedded in a file with application logic may select a higher CI level. Human classification still governs the delivery decision. Inspect behavior as well as filenames. A CSS change that affects hit testing or access to a control is functional. Shared wiring, dependency changes, persisted formats, timing, scheduling and exact musical behavior are high risk even when the diff is small. Persistence schema changes continue to require explicit owner approval.

## Local verification

Run these commands from the repository root on Node.js 22.

- Level 0 · `git diff --check` and review changed content and links. No application test command is required.
- Level 1 · `npm ci`, `npm run lint`, `npm run typecheck`, `npm run build` and `npm run build:web`. For workstation styles, build the portable version with `npm run release:workstation` and smoke-check the affected screen. For XenSound lab styles, use `node packages/xen-audio/scripts/build-lab.mjs`.
- Level 2 · Run only the relevant commands from the table below, not `npm run verify`. Browser scripts accept `XEN_BROWSERS=chromium` (default `chromium,firefox,webkit`) for a quicker local check. For example, `node --test apps/workstation/tests/navigator.test.mjs` verifies the navigator model, with the Workstation browser job covering the host interaction. Use package-wide tests or add dependent suites when the change reaches more than one assertion or component.
- Level 3 · Run the needed local checks and wait for **XenCore CI gate** and review on the PR. The existing `npm run verify -- --unit` and `npm run verify -- --browser` commands remain available. Browser setup uses Playwright 1.51.1 with Chromium, Firefox and WebKit and `PLAYWRIGHT_MODULE`. The workstation workflow shows the headless Linux audio configuration.

| Area | Automated coverage |
| --- | --- |
| Math and core tests | `npm test` against the checked-in bundle and again after `npm run build:web`. Production changes to the shared math core or its browser bundle select the full suite. |
| Xen Rhythm | `npm --prefix packages/xen-rhythm test` plus Music, Transport and Workstation regressions for package test changes. Music realizes beat-anchored events, Transport schedules them and Workstation consumes the same references. |
| Xen Music | `npm --prefix packages/xen-music test` plus model-to-audio rendering, Transport and Workstation regressions for package test changes. |
| Xen Audio | `npm --prefix packages/xen-audio test` plus native PCM, Music, Transport, Workstation and XenSound browser regressions for package test changes. |
| Xen Transport | `npm --prefix packages/xen-transport test` plus Workstation unit and browser regressions for package test changes. |
| Workstation controls and tests | `node --test 'apps/workstation/tests/*.test.mjs'` and the existing Workstation browser suite. The selection module also triggers model-to-audio integration, which imports it. Shared app wiring, recovery and persistence, sound playback, mathematical adapters, fixtures and browser test runners select full coverage. |
| XenSound lab and Spectral Studio | The audio unit suite and XenSound browser suite cover functional lab changes. The browser suite exercises the engines and both served and portable interfaces in Chromium on routine runs and in Chromium, Firefox and WebKit on full runs. |

The selector is [`scripts/ci-plan.mjs`](../scripts/ci-plan.mjs). Safe documentation and stylesheet paths and bounded functional paths are explicit. Every `docs/` file counts as documentation except the XenSound CI measurement JSON that the audio unit suite reads. Isolated Workstation editor, host and model modules and the per-area `*-browser.mjs` test modules select the Workstation unit and browser suites. XenSound lab pages and their browser tests select the audio and XenSound suites, and benchmark scripts select the measurements. The selector also reports the browser engines: Chromium for routine scopes and all three for full, nightly and release-candidate runs. Cross-engine regressions therefore surface in the nightly run; label a PR `ci:full` when a change is engine-sensitive. Unknown paths, mixed changes with high-risk files, and unavailable or empty comparisons select comprehensive regression. Keep its mapping current when adding a test entry point or changing dependencies. The plan uses the PR merge-base diff to select checks and verifies GitHub's merge candidate. Pushes compare the previous branch tip to the new tip. Moves count both paths, and GitHub's event-level path limits do not constrain the comparison.

## GitHub Actions

| Run | Coverage |
| --- | --- |
| PR to or push to `master` | **XenCore CI** reports the selected scope. Level 0 completes the gate without application checks. Level 1 verifies lint and build. Level 2 adds relevant regression suites. Level 3 runs every gating regression suite (units, Workstation browser, XenSound browsers and integrated reproducibility). Routine runs use Chromium only and leave the B.04 fixture matrix and XenSound measurements to the nightly scope. |
| Nightly on `master` | Starts at 06:23 UTC. Runs every browser suite in Chromium, Firefox and WebKit, lint and build, all unit suites, persistence capacity, Workstation browser, portable and native audio scenarios, XenSound browsers and measurements, the B.04 Chromium fixture matrix, and integrated clean-build and musical-fixture reproducibility. A merge queue, if enabled, verifies its synthesized commit with the same coverage. |
| Manually triggered full | In **Actions → XenCore CI → Run workflow**, select the ref and `full`. To escalate a PR to the same scope, add the `ci:full` label. |
| Release candidate | Dispatch `release-candidate` on the exact candidate ref, or push an `rc/*` or `v*` tag. This adds B.04 clean-build and dependency evidence, musical project round-tripping, Pages layout checks, and the MVP candidate artifact download and checksum verification. Inspect the gate and all evidence before using the candidate. Review any recorded advisory findings. |
| GitHub Pages | The separate publishing workflow builds and deploys on relevant `master` pushes or a manual run on `master`. It is outside the required merge gate. |

A newer run for the same PR cancels the superseded run because it checks the cumulative diff. Default-branch pushes verify their own ranges and continue independently. Scheduled and explicit candidate runs also continue independently.

The Actions summary lists the selected scope and each job's result. Job steps and logs identify the actual test commands, assertion failures and skipped steps. A selected job blocked by a failed prerequisite is shown as skipped and fails the gate. A skipped suite carries no pass result. Native audio diagnostics marked report-only and XenSound performance numbers remain measurements. Failed mandatory browser and render checks fail verification.

## MVP acceptance and records

Full MVP acceptance belongs to release milestones, material architectural changes and identified regressions in accepted behavior. Use the existing [B.04 audit](B04_1_RELEASE_CANDIDATE_AUDIT.md), [integrated acceptance record](B03_6G_INTEGRATED_ACCEPTANCE.md), and [physical-device and listening checklist](B04_2_MANUAL_ACCEPTANCE.md) for the candidate or affected behavior. Use the release-candidate workflow when this review requires fresh packaged evidence. For a release, tie automated results, device and listening observations, deployment smoke results and artifacts to the exact candidate commit. Automated browsers do not certify a physical device or a listening result.

Preserve prior acceptance records and artifact references. Reuse applicable evidence for previously accepted behavior. Report new results with the commit or run link. Record hardware or listening steps that could not be performed as open.

## Repository settings and administrator rollout

Observed on 2026-12-06, after PR [#25](https://github.com/NickVuci/XenCore/pull/25) merged:

- [Default branch safety](https://github.com/NickVuci/XenCore/rules/28852572) is active for the default branch, blocks deletion and non-fast-forward updates, and has no bypass actors.
- [Default branch review and CI](https://github.com/NickVuci/XenCore/rules/28852580) is active for the default branch. It requires a PR, one approval, resolved review threads, dismissal of stale approvals, and the `XenCore CI gate` check with strict up-to-date enforcement. The Repository admin role has an Always bypass for this ruleset only.
- The branch summary reports legacy protection disabled and no legacy required checks. The detailed classic protection endpoint returned HTTP 403 to the connected integration, so an administrator should confirm it in Settings.
- Repository auto-merge is disabled. Merge, squash and rebase are allowed.
- The selective CI workflow and Chromium-only routine browser coverage are already deployed on master.

### Routine development

For Level 0 and verified Level 1 changes, prefer the authorized owner direct-push path instead of creating a PR by default. Do not require a full MVP verification run or wait for post-push CI before making another independent low-risk edit. Inspect post-push failures and correct them promptly. The path-based planner may select a higher scope than the human classification; do not override or disguise the actual selected scope. Level 2 and Level 3 changes continue to follow the review and verification policy above. Moving interactive controls or changing their accessibility is functional unless inspection establishes otherwise.

For an older open PR, compare its base with current master and reconcile overlapping changes before relying on new CI results. Do not interpret a historical full run as evidence that the new selective workflow is ineffective. Do not bypass known functional failures simply to speed up a merge.

### Administrator options to reduce merge friction

The following are recommended options, not settings that were changed by the audit:

1. In [Default branch review and CI](https://github.com/NickVuci/XenCore/rules/28852580), retain `XenCore CI gate` as the sole required check, but turn off **Require branches to be up to date before merging** if the owner accepts the risk of merging without rerunning the gate on the latest combined branch state.
2. If independent human review is not available for ordinary functional PRs, the owner may set required approvals to zero; retain deliberate independent review for Level 3 under this policy. Do not remove review-thread resolution simply to ignore unresolved defects.
3. In [Settings → General](https://github.com/NickVuci/XenCore/settings), enable **Allow auto-merge** so eligible PRs can merge once requirements pass.
4. Confirm [classic branch settings](https://github.com/NickVuci/XenCore/settings/branches) do not impose additional obsolete checks. Keep the separate safety ruleset active, without bypasses.

GitHub ruleset bypass is actor-based, not diff-based. It does not inspect CI risk classification before allowing a direct push; the owner is responsible for using it only within the approved policy.
