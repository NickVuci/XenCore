# B.04.4 — MVP validation and final release

**ACTIVE — feature freeze.** B.05.3 and every later feature are blocked until explicit owner acceptance and separate authorization. B.05.1–2 were merged via #7; XenSound remains standalone, with no workstation instrument wiring. Preserve v5, exact identities, temporal semantics, legacy sound and existing public interfaces.

## Frozen executable baseline
- Merge commit: c43ac948d6ae835063dd4eee6a0861b61f972687.
- Verified incoming head: 2b0d2d7a885a3c6000922633508469bb3a686102, based on master 69b9e6ddc00c71fc2586737363c55d8dcf6cb8ea.
- Prior PR CI: 47530226436 core; 47530226473 music; 47530226426 audio; 47530226466 workstation; 47530226425 sound; 47530226443 reproducibility; 47530226441 baseline; 47530226508 Pages build (deploy skipped on PR). All workflow conclusions success; this is not post-merge or hardware acceptance.
- See B04_2_MANUAL_ACCEPTANCE.md, B03_6G_INTEGRATED_ACCEPTANCE.md, B04_1_RELEASE_CANDIDATE_AUDIT.md and xensound/B05_2_ACCEPTANCE.md for inherited requirements and measured thresholds.

## Acceptance protocol
Build the candidate and lab on the same commit; archive SHA256 hashes and exact workflow IDs. Open the lab from the generated artifact; use its ten original canonical v5 fixtures and integrated composition exercises in the full workstation. Start one report per physical device/browser/origin/audio output and candidate; export after each session. Record actual observations and evidence references. Keep subjective judgments separate from objective failures. Never mark a skipped, unavailable or unperformed test as passed. Retest fixes on a new candidate; retain original reports. All applicable gates must have explicit evidence, and any non-applicable or unavailable gate requires rationale and owner review.

| Domain | Automated gate | Owner/manual gate |
|---|---|---|
| Math | existing core exact identities, canonical ratio/ED/MOS, finite boundaries, numeric thresholds | inspect expected frequencies, non-octave scale, aliases |
| Freeform | native coordinator, canvas selection, pointer, precision, undo/redo | draw and edit phrase, continuous curves, overlap, selection, touch |
| XenTonal | context transactions, roots, exact inverse transforms, stale previews | build references, preserve/follow, detach, restore, inspect aliases |
| Rhythm | rational arithmetic, variable tempo, inverse mapping, beat/seconds events | concurrent clicks, phases, rhythmic editing, tempo changes |
| Audio and transport | native PCM, schedule/cancel/seek, real three-engine browser workflows, legacy oracle and standalone sound | audible playback, interruption, dropouts, sound quality |
| Persistence | canonical v5 roundtrip, legacy imports, invalid inputs, recovery and capacity | save/reload, two-tab conflict, storage denial, recovery and exported backup |
| Usability | browser and portable regression, no network for portable | keyboard/mouse, actual phone touch, orientation, performance |
| Release | two clean reproducible builds, lint, all package suites, lab tests, artifact hashes, Pages smoke | actual desktop Safari, iPhone Safari and Android Chrome where available; explicit owner decision |

## Defect policy
S0 = corruption/data loss, crash preventing ordinary use, incorrect exact identity or dangerous audio; S1 = essential task blocked or material pitch/time/playback error; S2 = material usability or nonessential degradation with workaround; S3 = minor cosmetic/documentation. Record reproducibility (always/intermittent/once/unknown), musical impact, architectural implications (none/local/shared/architecture review), expected/actual behaviour, evidence, commit, device, steps and related case. No open S0/S1 at release. Resolve material S2 or document owner-approved deferral with workaround; no architectural expansion without authorization. Re-run complete suites after every correction batch. Never change the test oracle solely to silence a regression.

## Release stages
1. Baseline integration (merged); fresh post-merge regression evidence required.
2. Lab build and browser verification; separate report format, not a new project persistence schema.
3. Physical/device and composition exercises; subjective listening and usability assessments.
4. Defect triage/fixes only; rerun all gates on each candidate; verify two independent builds.
5. Prepare proposed version 0.1.0-mvp (version label provisional, not a published tag): portable workstation, lab, original v5 projects, installation/usage docs, manifest and SHA256, CI records, known limitations, hosted deployment with actual smoke result.
6. Obtain explicit owner release acceptance. Only then tag/publish versioned final release; do not start B.05.3 until separately authorized.

## Known limitations
Prior Firefox offline mid-render cancellation measurement was skipped because OfflineAudioContext.suspend is unavailable; preserve the explicit limitation and use real-time cancellation coverage. Physical performance, desktop Safari, iOS, Android, subjective listening, and owner approval remain NOT RUN. Prior PR Pages deploy was skipped; do not infer current hosted availability from its successful build. Recovery is not a backup. Prior B.04.2 capacity targets remain load <=2 s, edit/retune p95 <=50 ms, viewport p95 <=16.7 ms at 60 Hz (record real measurements; no claim from headless emulation). Retain phase-8a-temperament as post-MVP backlog.
