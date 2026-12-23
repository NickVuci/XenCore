# XenCore on GitHub

How to work here is in [AGENTS.md](../AGENTS.md): what XenCore owns, what it may import, how to test and how to ship. This page has the settings and habits around it.

## What runs by itself

- [Verify XenCore](../.github/workflows/verify.yml) runs on every pull request and on `master`: lint, type check, a check that the committed browser library matches the source, and every test. On `master` it then publishes the library and tags the version. There is no other way to publish, so a push that fails a test never reaches the lessons.
- [Nightly](../.github/workflows/nightly.yml) runs the endurance tests. It reports and never blocks.

## Rules on `master`

Checked on 23 December 2026:

- [Default branch safety](https://github.com/NickVuci/XenCore/settings/rules/28852572) stops anyone from deleting `master` or rewriting its history.
- [Default branch review and CI](https://github.com/NickVuci/XenCore/settings/rules/28889074) asks for a pull request and a green `XenCore CI gate`. Repository admins and two connected apps, one of them the ChatGPT Codex Connector, can bypass it.

## Branches

Work on a short-lived branch, merge it with a pull request and delete it. Never force-push `master` or rewrite what is published.

58 branches from before 5 December 2026 live on as tags called `history/<branch>`. To bring one back:

```sh
git push origin 'history/<branch>^{commit}:refs/heads/<branch>'
```

## Records of finished work

`docs/` holds what is true now, and how the maths, rhythm, pitch and file format were worked out. The records of finished stages of the Studio, its rhythm controls, the first releases and the sound engine left on 23 December 2026, along with their screenshots. [They are all in version v0.1.1](https://github.com/NickVuci/XenCore/tree/v0.1.1/docs). XenSound keeps its own in [docs/history](https://github.com/NickVuci/XenSound/tree/main/docs/history).

Labels in comments and tests point there: `B.07.4` is the file that begins `B07_4`, and the rhythm decisions (`B07-D07`) and requirements (`R-023`) are in [B07_1](https://github.com/NickVuci/XenCore/blob/v0.1.1/docs/B07_1_XEN_RHYTHM_SPECIFICATION.md). The MIDI decisions (`B08-D01`) are in [MIDI_EXPORT.md](MIDI_EXPORT.md), and the sound decisions (`D-030`) in [XenSound](https://github.com/NickVuci/XenSound/blob/main/docs/history/DECISIONS.md).

An automated browser doesn't stand in for a phone or a pair of ears. A check that needs one stays open until someone has done it, and is listed in [XenStudio's status](https://github.com/NickVuci/XenStudio/blob/main/docs/STATUS.md) and [XenSound's](https://github.com/NickVuci/XenSound/blob/main/docs/STATUS.md).
