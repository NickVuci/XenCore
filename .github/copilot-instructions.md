# Instructions for coding assistants

This replaces a VS Code scaffolding template that did not describe this repository. It was retired in B.04.3.

- Read [docs/README.md](../docs/README.md) first. It separates current documents from historical records.
- `master` is the authoritative MVP. Branch policy and live branches: [docs/BRANCHES.md](../docs/BRANCHES.md). Never force-push or rewrite history.
- Preserve the approved musical architecture, exactness and determinism ([docs/EXACTNESS.md](../docs/EXACTNESS.md), [docs/DETERMINISM.md](../docs/DETERMINISM.md)). Persistence schema changes need explicit owner approval.
- Verify with `npm ci`, `npm run lint`, then `npm run verify -- --unit`. The full browser stage (`npm run verify -- --browser`) needs Playwright Chromium, Firefox and WebKit. Do not weaken, skip or retry-to-green tests, and never report an unexecuted test as passed.
- Physical-device and listening acceptance cannot be replaced by emulation.
