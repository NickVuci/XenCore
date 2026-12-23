# M.01–M.09 · Exact tuning and analysis

## Using the tools

Open XenStudio's tuning rail with **T** and expand **Scale analysis & tuning files**. Select a reference to inspect it. **Use diamond** puts an odd-limit collection in the rail. To hear a mapped scale, choose Meantone, keep the exact generator `5^(1/4)`, and press **Add mapped scale**. The new reference becomes available for guides and snapping. The mapping sends both 5/4 and 81/64 to the same pitch because it tempers out 81/80. The project retains both source identities.

The companion IntroToXen Reference Library uses the same browser build. Open an interval's details to compare nearest steps and patent-val steps, see MOS sizes for that generator and find catalog mappings that temper the interval out.

## Reproducing a comparison

Run from an ES module at the repository root after `npm run build:web`.

```js
import * as x from './public/xen-tune-core.browser.js';

const v = x.parseExactInterval;
const subgroup = x.createPrimeTemperamentSubgroup([2n, 3n, 5n, 7n, 11n]);
const val = x.patentVal(12n, subgroup);
const report = x.analyzeEd(val, 12n, v('2'), [v('11/9')]);
console.log(report.points[0]); // nearest 3n, mapped steps 4n
console.log(x.mosEmbeddings(5, 2, 31)); // 5 large steps of 5, 2 small steps of 3
const meantone = x.catalogMapping('meantone');
console.log(x.isTemperedComma(meantone, v('81/80'))); // true
```

## Mathematical conventions

- **M.01 · Intervals and notation.** Use `parseExactInterval` for a ratio, a product of rational powers, a canonical key prefixed with `key:`, or an ED step such as `7\12` or `6\13<3>`. A whole expression may be rational even when its terms are irrational. Monzo, val and mapping readers take an explicit ordered basis. Keep cents outside exact identity.
- **M.02 · Just intonation.** `harmonicSegment`, `oddLimitDiamond`, `jiLattice`, `analyzeJiChord` and `jiDistance` retain the partials, generating pairs or subgroup coordinates used in the calculation. The 15-odd-limit diamond has 64 cells and 49 distinct octave-reduced ratios.
- **M.03 · Equal divisions.** `nearestEdIndex` compares exact half-step boundaries and resolves ties upward. A patent val rounds each basis element once. For 11/9 in 12-EDO it gives 42 − 2 × 19 = 4, whereas the interval itself rounds to 3. Consistency refers to the supplied interval set. `analyzeEd` checks the equave separately because a composite equave can miss its requested step count. `rankEqualDivisions` sorts by RMS error in cents. `commonEd` assumes a shared period.
- **M.04 · Regular temperaments.** The 47 catalog mappings use the existing ordered subgroup API. `canonicalMapping` and `mappingsEquivalent` compare saturated row spaces on the same basis. Use `commaLatticeInfo` to check the index before saturation. For example, a squared primitive comma generates a sublattice of index two. Joins sum rational val spaces and meets intersect them. Rank-zero results are unsupported. `rebaseTemperament` changes the source basis, while `changeGeneratorBasis` changes generator coordinates and preserves the realization.
- **M.05 · Tuning.** Weil-Euclidean, constrained Weil-Euclidean and prime least-squares optimizers return numerical generator sizes in cents. `compareGeneratorTunings` evaluates candidate errors on a common basis. The rail shows estimates and takes a separate exact generator for constructing a scale.
- **M.06 · MOS.** `discoverMos` walks exact generator ranges up to the requested size and reports equal-division closure. Functions for parents, daughters, brightness and ED embeddings handle repeated words. `mosEmbeddings` requires positive integer sizes with L > s. Nominal realizations can also preserve equal or collapsed steps.

## M.07 · Project compatibility

The project envelope stays the same. The pitch context reader accepts both `xen-pitch-context-v1` and `xen-pitch-context-v2`. A context without construction data still writes v1. A new interval division, generator chain or MOS construction uses v2, including when the source tuning is embedded in a selection. Older readers need updating to open v2. Loading an old inventory cannot recover missing construction history.

The reader reconstructs divisions with family, direction, span and repetition. It reconstructs chains with generator, bounds and any explicit mapping. MOS records carry word, rotation, exact steps and optional weights. A selected MOS also retains its source tuning and member IDs. The reader rejects inconsistent recipes and inventories. The standalone v1 tuning-reference serializer remains an inventory format.

## M.08–M.09 · Integration and files

Choose a periodic reference and a MIDI root key. Download both Scala files using the same settings. The first sounding pitch anchors the key, including any origin offset. Coincident aliases use one key. The period closes the scale. Finite references need an explicit period before keyboard export.

- `mapKeyboard` supplies the same 128-key mapping to all writers. `exportScl` writes ratios where possible and cents otherwise. `exportKbm` writes the matching key map. `exportTun` writes AnaMark tuning data.
- `exportMts` returns a 408-byte non-real-time MIDI Tuning Standard bulk dump with a checksum. By default an out-of-range pitch raises an error. XenStudio uses the explicit `unchanged` option, writes `7f 7f 7f` for each affected key and reports the count. If no pitch fits it cancels the download.
- These downloads describe the resulting pitches. Save the project to keep exact construction history. The existing Notes + tuning files MIDI export remains separate.

## Regression coverage

See [source and browser examples](../test/math.integration.test.ts), [project round trips](../packages/xen-project/tests/tuning-constructions.test.mjs) and the [tuning rail browser flow](https://github.com/NickVuci/XenStudio/blob/main/apps/workstation/tests/tuning-rail-browser.mjs). The phase 8 catalog, algebra, notation and tuning tests are preserved alongside these cases. Hardware playback, listening and device import require separate observation.
