# B.07.3 — References: grid list, editor, polyrhythm, alignment and guide hierarchy

**Status:** Implemented on branch `claude/magical-curie-agmnme`; awaiting owner review. No pull request has been opened.
**Date:** 2026-12-06.
**Builds on:** [B.07.2](B07_2_RHYTHM_RAIL.md). The owner accepted its D02 deviation (all four sections visible at once) and asked to proceed.
**Specification:** [B07_1_XEN_RHYTHM_SPECIFICATION.md](B07_1_XEN_RHYTHM_SPECIFICATION.md), §7.3 stage 3: CG-02 to CG-13, CG-16, CG-17 and B07-D18.
**Project schema:** unchanged. Every reference edit is one `{kind:'rhythm'}` command through the existing coordinator. Selectors stay session settings.

## 1. What changed for the user

The **References** section of the Rhythm bar is now a working editor for every grid, not just `main`.

- **Grid list:**
  - Each grid is a card: `name · period beats · origin`, its level chain (e.g. `group 3 › pulse 7 › subdivision 14`, with "(accented)" where accents are set), and one row per level with the existing **View / Snap / Click** checkboxes, indented by depth.
  - Click a grid's name to select it for editing.
  - **Duplicate** copies the grid under the first free name (`main-2`).
  - **Remove** asks first ("Remove grid triples (levels cycle, pulse) and its View, Snap and Click choices? Notes never move.").
  - A note appears when no Snap, Click or View level is chosen, so an inert switch is explained.
- **Alignment line:** exact and in plain words. Example: "all 3 grids repeat together every 4 beats; their cycle starts coincide every 4 beats, first at beat 0". It says "never coincide" when the origins make that impossible.
- **Add polyrhythm:** a ratio (3:2, 4:3, 3:4, 5:4, 5:3, 7:4 offered, up to 8 streams) over a span in beats adds one equal-pulse grid per stream (`poly3`, `poly2` …) in one undoable edit. Names never overwrite an existing grid.
- **Grid editor:** shows the selected grid, plus a one-cycle **preview strip** with tick height by role and the exact beat of each boundary on hover. It also offers:
  - **Load fields from grid:** fills the Add / replace fields from the selected grid. It reproduces presets and grids made with those fields exactly, and names any level the fields cannot express (that level would be dropped if replaced; Undo restores it).
  - **Add a level:** parent (suggested from the grid's levels) and new ID, divided by **weights** (as before), **equal parts**, **equal parts per parent step** or **weights per parent step**.
  - **Accents** (disclosure): one weight per step of a chosen level; empty clears.
  - **Phase and rotation** (disclosure): an exact, possibly negative **shift** of the whole grid, and **rotate** to a boundary shared by all levels. An impossible rotation is explained and changes nothing.
- **Custom `main`:** when `main` no longer matches a preset, the quick strip shows **Edit in References**. It opens the bar and selects `main`.
- **Guides on the canvas (B07-D18):**
  - **Hierarchy by role:** cycle solid, group solid but lighter, pulse dashed, subdivision dotted.
  - **Grid order:** guides from the second and later grids use a different dash rhythm, so they are never told apart by colour alone.
  - **Dense views:** when a view would draw more than 512 guides, the finest chosen levels are hidden first and named ("Finest guides hidden at this zoom (main subdivision). Snap and click targets are unchanged; zoom in to see them."). Previously every guide was hidden.

## 2. Files

| File | Change |
|---|---|
| `apps/workstation/rhythm-references-model.mjs` | **New, pure.** Level description, summaries, alignment, form ↔ grid, cycle preview, guide style, density tiers and lower bound, and plans for duplicate, remove, polyrhythm, add level, accents, shift and rotate. Built only from xen-rhythm constructors |
| `apps/workstation/rhythm-references.mjs` | **New.** References DOM controller: grid list and selectors (moved from `app.mjs` unchanged in behaviour), row actions, editor, preview, polyrhythm and the established forms (moved verbatim) |
| `apps/workstation/rhythm-rail.mjs` | Exposes `run` (commit with inline confirmation) and `open`. Shows **Edit in References** for a custom `main` |
| `apps/workstation/app.mjs` | Target list and grid-form code moved to the new module. `drawGrid` applies role and grid styling and level-aware density |
| `apps/workstation/index.html` | References section rebuilt. All 36 original IDs are kept, plus new controls (`rhythm-alignment`, `rhythm-target-note`, `rhythm-poly-*`, `rhythm-editor-state`, `rhythm-preview`, `rhythm-grid-load`, `rhythm-ref-message`, `rhythm-refinement-mode`, `rhythm-accent-*`, `rhythm-shift*`, `rhythm-rotate*`, `rhythm-edit-main`) |
| `apps/workstation/style.css` | Guide hierarchy, grid cards, preview, disclosures, coarse-pointer sizes |
| `apps/workstation/README.md` | References paragraph |
| `apps/workstation/tests/rhythm-references.test.mjs` | **New**, 6 unit tests (R-021 to R-024 plus form round-trip) |
| `apps/workstation/tests/rhythm-references-browser.mjs` | **New** browser suite, wired into `browser.mjs` for every engine |
| `packages/xen-rhythm/integer.mjs` | **New.** `bigInt(n)`: safe-integer check, then `BigInt(String(n))`. Used for every Number → BigInt conversion in `reference.mjs`, `collection.mjs`, `alignment.mjs`, `editing.mjs` and `tempo-map.mjs` (§4a) |
| `packages/xen-rhythm/tests/integer.test.mjs` | **New**, 2 tests: helper semantics, and guide enumeration over -50..800 with exact 2/7 spacing |
| `docs/b07/b073/` | Desktop and mobile screenshots of References |

No existing test was changed. The only change outside the workstation is the xen-rhythm conversion helper; its public API is unchanged.

## 3. Semantics preserved

- **No reference edit moves a note.** Unit tests compare events byte for byte for duplicate, remove, accents and shift. The browser suite compares `music` before and after every References action.
- **Exact values:** polyrhythm 3:4 over 4 beats gives onsets `0, 4/3, 8/3` and `0, 1, 2, 3`. Shift `-1/3` stores origin `-1/3` with spans unchanged. Accents `2, 1, 0, 1.5` are stored as `2/1, 1/1, 0/1, 3/2`.
- **Undo:** one undo entry per action, with plain labels ("Add polyrhythm 3:2", "Duplicate grid", "Set accents", "Shift grid phase", "Rotate grid", "Remove rhythmic grid"). Undo restores the identical collection object.
- **Other grids:** byte-identical after any edit to one grid.
- **Snap and click** use their own selections. Density only reduces what is *drawn*.
- **Established forms:** Add / replace, Remove named grid, Append subdivision (weights is the default mode) and Set main grid behave exactly as before. The B.02.6e acceptance run in `browser.mjs` passes unchanged.

## 4. Decisions and deviations

- **Row actions are visible buttons** (Duplicate, Remove), not the wireframe's "⋯" menu. This is simpler, touch-friendly and needs no menu keyboard model.
- **"Remove named grid" in the form stays immediate** (undoable), while the row **Remove** asks first. Adding a confirmation to the old button would change an existing test's steps (D15). The form button requires typing the grid's name, which is already deliberate.
- **Duplicated and polyrhythm grids get the default selectors** (all levels View and Snap; cycle and pulse Click), the same as any new grid. They do not copy the source's selectors.
- **Density uses a lower bound** to skip tiers that cannot fit. A selection draws at least as many guides as its densest single level, so tiers above 512 on that count are not queried; the rest are decided by the exact query. Without this, a far zoom-out spent up to 43 ms per redraw on failed attempts; with it, 17 ms (§5).
- **Not in this stage:**
  - bar.beat ruler labels (CG-18, optional and approve-N);
  - grid scaling (CG-11 scale, deferred by the spec);
  - rename (CG-15, out of B.07);
  - hearing accents: the metronome already plays accents above 1, and the Metronome section is B.07.7.

## 4a. Firefox engine fault and the xen-rhythm fix

CI failed on Firefox only: the dense-view step showed "Guides hidden" where Chromium dropped only the finest level. Several diagnostic CI rounds narrowed it to the JavaScript engine, not the app:

- Once a function was hot (JIT-optimised), `BigInt(number)` on a small safe integer sometimes returned garbage (for example `BigInt(14)` gave `4576571499686658062`).
- In xen-rhythm this broke guide enumeration ("p is undefined" in `guideAt`) and made exact guide counts disagree, so every density tier failed.

The fix converts through the decimal string, `BigInt(String(n))`, which the fault does not affect. It is applied in one helper (`packages/xen-rhythm/integer.mjs`) used by every conversion in xen-rhythm. `referenceGuidesInRange` also counts with a Number and converts once per guide. Results are identical on every engine; the unit test checks a long enumeration exactly.

- Commit: `fix(xen-rhythm): convert Numbers to BigInt through their decimal string`. After it, CI's Core and Xen Workstation jobs both passed, Firefox and WebKit included.
- Not changed: xen-math's `BigRational.fromInt(number)` uses the same conversion. No failure has been seen there, but the same workaround may be needed if one appears.
- The temporary diagnostics used to find the fault have been removed.

## 5. Verification (actual results, this container)

| Layer | Result |
|---|---|
| `npm run verify -- --unit` | **Pass.** Core 359/359 (twice), xen-music 69/69, xen-audio 63/63, xen-transport 17/17, xen-rhythm 62/62, workstation 120/120 (including the 6 new References tests), persistence-capacity pass |
| `browser.mjs`, Chromium | **All suites pass**, including "Rhythm references passed: grid list and selectors, polyrhythm, alignment, guide hierarchy, phase shift, rotation error, accents, count refinement, load fields, duplicate, confirmed remove, snap note, level-aware density, custom main, narrow layout", and the unchanged B.02.6e, rail, tuning, canvas, recovery, evaluation and integrated suites |
| Firefox / WebKit | Not installed here. CI runs them (the new suite is registered for every engine): **pass** after the §4a fix |
| Latency, standard fixture | Paired runs, viewport p95: 10.0 / 9.7 / 8.5 ms (B.07.3) vs 8.5 / 9.3 / 9.0 ms (B.07.2). Within run-to-run noise; gesture and commit unchanged |
| Dense guides | 7/8 ÷4 plus a 5:4:3 polyrhythm at 120 BPM. Synchronous redraw p95 at 8 s / 60 s / 400 s view: 9.7 / 12.8 / 17.4 ms, drawing 153 / 421 / 401 guides. B.07.2 drew nothing at the last two zooms (all hidden) |

Requirements covered: R-021, R-022, R-023 and R-024, with R-001 to R-020 still green.

## 6. Open items

- Real-device checks are still outstanding (owner). Firefox and WebKit pass in CI.
- xen-math `BigRational.fromInt` may need the same Firefox workaround (§4a).
- Guide drawing at extreme zoom-out is about 17 ms, slightly over one frame (16.7 ms). It happens only when hundreds of guides are visible. A later pass can reuse line elements if this shows up in use.
- PR #18 and branch `claude/relaxed-hopper-qfhajb` are still open.

## 7. Next stage

**B.07.4, Tempo:** point table, constant/variable mode, the optional aligned tempo graph (D06/D07, D17) and the playhead tempo read-out (R-025 to R-028).
