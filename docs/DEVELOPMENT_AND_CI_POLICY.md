# XenCore development and CI policy

The working rules are in [AGENTS.md](../AGENTS.md): what XenCore owns, what it may import, how to test and how to ship. This page keeps what does not fit there.

## GitHub Actions

[Verify XenCore](../.github/workflows/verify.yml) runs on every pull request and on `master`: lint, type check, a check that the committed browser library matches the source, and every test. On `master` it then publishes the library and tags the version. There is no other way to publish, so a direct push that fails a test does not reach the lessons.

[Nightly](../.github/workflows/nightly.yml) runs the endurance tests. It reports and never blocks.

Until 23 December 2026 XenCore also assembled, tested and published XenStudio and XenSound from pinned copies, with a script that chose the checks for each change. Each repository now does this for itself. Three things ended with that arrangement and were not replaced: the check that two clean builds are identical, the B.04 and MVP evidence packages, and XenCore's own XenSound benchmark, which XenSound's nightly benchmark supersedes. Older records in this folder still describe them.

## Repository settings

- [Default branch safety](https://github.com/NickVuci/XenCore/settings/rules/28852572) blocks deletion and force pushes on `master` with no bypass.
- [Default branch review and CI](https://github.com/NickVuci/XenCore/settings/rules/28889074) requires a pull request and the check named `XenCore CI gate`. Repository admins and the ChatGPT Codex Connector could bypass it when this was last checked, on 11 December 2026.

## Acceptance records

Preserve earlier acceptance records and their artifact references. Reuse them where they still apply, and record new results with the commit or run they came from. Automated browsers do not certify a physical device or a listening result: those need their own observations, and any step that could not be performed stays open. The open list is the [physical-device and listening checklist](B04_2_MANUAL_ACCEPTANCE.md).
