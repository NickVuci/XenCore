# B.07.6a — Selecting a grid loads its fields

**Status:** Implemented on branch `claude/rhythm-select-loads-fields`; awaiting review.
**Date:** 2026-12-06.
**Source:** Rhythm controls UX/UI audit, finding F3 (owner approved the audit's plan on 2026-12-06).
**Risk level:** 2 (workstation control behaviour). **Project schema:** unchanged.

## Defect

In References, clicking a grid card selected it but left the grid-editor fields as they were. With poly3 (three pulses) selected after main (4/4 ÷2), the fields still read period 4, pulse weights 1,1,1,1 and subdivision 1,1. Pressing **Add / replace grid** then rebuilt poly3 as a four-pulse grid with a subdivision. Undo restored it, but nothing warned the user. The fields were only correct after pressing **Load fields from grid**.

## Change

- Selecting a grid (its card, a new polyrhythm, or any other selection path) now loads that grid's fields. If the form cannot express the whole grid, the existing explanation is shown at once; otherwise the load is silent.
- The upsert button names its effect: **Add grid** for a new ID, **Replace poly2** for an existing grid. The element ID `rhythm-grid-upsert` is unchanged.
- **Load fields from grid** still works and reports as before.

No document, history or snapping behaviour changed.

## Verification (Chromium, local)

| Check | Result |
|---|---|
| `node --test apps/workstation/tests/rhythm-*.test.mjs` | 40/40 pass |
| `rhythm-references-browser.mjs` with the new F3 assertions (selecting poly2 shows `2,2`, period 4, no subdivision; button reads "Replace poly2") | Pass |
| `rhythm-rail-browser.mjs` | Pass |

Firefox and WebKit were not run locally; CI covers them in its nightly and full scopes.
