> **Historical.** This is the original xen-tune-core math library plan. Its design rules (exactness, determinism, symbolic before evaluated) still apply; its phases and status do not. Current status: [ROADMAP.md](../ROADMAP.md). Overall plan: the platform [master plan](https://github.com/NickVuci/IntroToXen/blob/main/PROJECT_GUIDE.md).

## Phase 1 objective

Implement the **first real exact math substrate** needed everywhere: **BigInt-based rational arithmetic + exact rational interval primitives**, with tests and invariants. No factoring yet, no ED/OD/UD logic, no MOS logic.

---

# Phase 1 workstreams and dependencies

I’m splitting Phase 1 into **8 tasks**. Some can run concurrently, but anything that touches the same files should be sequential.

## Task 1 — BigInt utilities (sequential starter)

**Goal:** shared exact integer helpers used everywhere.

**Files**

- `src/core/bigint.ts` _(new; or use existing core file naming conventions)_
  - `abs(a: bigint): bigint`
  - `sign(a: bigint): -1 | 0 | 1`
  - `gcd(a: bigint, b: bigint): bigint` (Euclid)
  - `lcm(a: bigint, b: bigint): bigint`
  - `powBigInt(base: bigint, exp: bigint|number): bigint` (non-negative only)
  - `isEven(a: bigint): boolean`

**Tests**

- `test/bigint.test.ts`
  - gcd symmetry, gcd with 0, negatives
  - lcm relation `lcm(a,b) * gcd(a,b) = |a*b|` for nonzero
  - pow edge cases (0^0 either forbid or define—pick and test)

**Notes**

- Decide and document whether `powBigInt(0,0)` throws.

**Dependency:** none.

---

## Task 2 — BigRational core type (sequential; depends on Task 1)

**Goal:** canonical reduced fractions with safe arithmetic.

**Files**

- `src/core/bigRational.ts` _(new)_
  - Internal invariant: `den > 0`, `gcd(|num|,den)=1`
  - Constructors:
    - `static from(num: bigint, den?: bigint): BigRational` (normalize + reduce)
    - `static fromInt(n: bigint|number): BigRational`

  - Accessors: `num`, `den`
  - Ops: `add`, `sub`, `mul`, `div`, `neg`, `inv`, `abs`
  - Comparisons: `cmp(other): -1|0|1`, `eq(other): boolean`
  - String: `toFractionString()` (e.g., `"-3/2"`, `"5/1"`)

**Tests**

- `test/bigRational.test.ts`
  - normalization invariants: sign in numerator, den positive, reduced
  - arithmetic correctness on varied signs
  - division by zero throws `InvalidIntervalError` or `NonExactOperationError` (choose one and stick)
  - compare correctness using cross-multiplication (no float)

**Dependency:** Task 1.

---

## Task 3 — Rational parsing/formatting (can be concurrent with Task 4; depends on Task 2)

**Goal:** minimal exact parsing for fraction strings used by notations/convert.

**Files**

- `src/notations/ratio.ts` (extend)
  - `parseFraction(str): BigRational` (accept `a/b` and `a`)
  - whitespace handling, `+` sign optional
  - reject decimals here (decimal ratio belongs elsewhere)

- `src/convert/exact/rational.ts` (extend)
  - `tryToFraction(expr)` stub remains until IntervalExpr exists, but add:
  - `fractionToBigRational(numer: bigint, denom: bigint)` helper if needed
  - Keep the file compiling without IntervalExpr implementation

**Tests**

- `test/ratioNotation.test.ts`
  - parse `3/2`, `-3/2`, `  3/2  `
  - parse `7` => `7/1`
  - reject `3//2`, `3/`, `/2`, `1.5`

**Dependency:** Task 2.

---

## Task 4 — Approx/universal values: precision + rounding types (can be concurrent with Task 3)

**Goal:** lock the types used by universal conversions before implementation.

**Files**

- `src/convert/types.ts`
  - `RoundingMode` enum union
  - `PrecisionSpec` union (`fixed`, `sig`)
  - `ToleranceSpec` (for cents tolerance etc.)
  - No behavior; just types + doc comments

**Tests**

- None required (type-level only), but you can add a compile-time “smoke” by importing types in a test.

**Dependency:** none.

---

## Task 5 — ApproxRatio representation decision (sequential; depends on Task 2, but can be started as design task now)

**Goal:** implement the chosen representation for parsed universal values so cents/decimal parsing has a home.

**Recommended implementation for Phase 1**
Implement an **explicit data type** in `core/types.ts` without committing to full `IntervalExpr`:

- `export type ApproxRatio = { kind: "ApproxRatio"; value: string; meta: {...} }`

Where:

- `value` is a decimal string (not JS number)
- `meta` includes `source`, `precision`, `rounding`, `original?`

**Why now?**
It unblocks cents/decimal notation parsing without implementing full IntervalExpr algebra.

**Tests**

- `test/approxRatio.test.ts`
  - construct object, verify fields, no behavior required

**Dependency:** Task 4 for precision/rounding types (or duplicate minimal types in core if you prefer—better to reuse).

---

## Task 6 — Cents & decimal ratio notation parsing (concurrent with Task 7; depends on Task 5)

**Goal:** allow universal notations to parse into ApproxRatio objects (no evaluator yet).

**Files**

- `src/notations/cents.ts`
  - `parseCents("100.00c") => { kind:"CentsValue", cents:"100.00" }` OR directly `ApproxRatio`?
  - Recommendation for Phase 1: parse into a _universal value object_:
    - `{ kind: "Cents", value: "100.00", ... }`

  - Do not attempt to convert to ratio yet (needs log/exp)

- `src/notations/decimalRatio.ts`
  - parse decimal numeric strings into `{ kind:"DecimalRatio", value:"1.5" }` or `ApproxRatio`

**Tests**

- `test/universalNotations.test.ts`
  - parse `100c`, `100.00c`, `-50.5c`
  - parse `1.5`, `0.999`, `-2.0` (if allowed—decide)
  - reject `1.2.3`, `c100`, `100` in cents parser (must end with `c`)
  - reject exponent notation unless you explicitly want it (`1e-3`)

**Dependency:** Task 5.

---

## Task 7 — Exact JI odd-limit (early win; depends on Task 2; can be concurrent with Task 6)

**Goal:** implement your odd-limit definition for rational intervals.

**Files**

- `src/ji/classify.ts` (begin real implementation for odd-limit only)
  - `oddLimitOfBigRational(x: BigRational): bigint`
  - Implementation: extract `num`, `den`, divide out factors of 2 from each until odd, return max(oddNum, oddDen)

**Tests**

- `test/oddLimit.test.ts`
  - `12/7 -> 7` (as you defined)
  - `3/8 -> 3` (num odd, den reduces to 1)
  - `-12/7 -> 7` (sign ignored for odd limit)
  - `1/1 -> 1`
  - `0/1` decide behavior (odd-limit undefined; should throw `InvalidIntervalError`)

**Dependency:** Task 2.

---

## Task 8 — IntervalSet canonical contract: minimal working implementation for rationals (optional in Phase 1, but useful)

**Goal:** implement a very small “canonical set” for BigRational intervals only, to support early JI set generation later.

**Files**

- `src/core/intervalSet.ts`
  - Keep interface, add a concrete helper:
    - `canonicalizeBigRationalSet(items: BigRational[]): BigRational[]`
      - reduce duplicates via `toFractionString()` key
      - stable sort by exact compare (`cmp`)

  - This does not require IntervalExpr

**Tests**

- `test/intervalSet.test.ts`
  - dedupe works
  - sort order stable
  - identical input in different order -> same output

**Dependency:** Task 2.

---

# Concurrency map

### Can run in parallel immediately

- **Task 4** (convert types)
- **Doc-only review / tightening guard tests** (no code overlap)

### After Task 1 + 2 are done, parallelize

- **Task 3** (fraction parsing)
- **Task 7** (odd limit)
- **Task 8** (canonical BigRational set)

### After Task 5 is done, parallelize

- **Task 6** (cents/decimal parsing)
- Any small refactors to notations dispatch (`notations/parse.ts`), if needed

### Must be sequential

- Task 1 → Task 2
- Task 4 → Task 5 (if ApproxRatio references those types)
- Task 5 → Task 6

---

# Phase 1 acceptance criteria

1. `BigRational` exists and is fully tested (no floats, canonical invariants enforced).
2. Fraction parsing works and rejects decimals.
3. Universal notations parse into an explicit “universal/approx” value type (no silent exactness).
4. Odd limit classification works exactly per your definition.
5. Optional: canonical set helper for `BigRational` works deterministically.
6. All existing Phase 0 guardrail tests still pass; no forbidden imports introduced.

---

# Suggested branch strategy

- `phase-1-bigrational` (Tasks 1–2)
- merge, then branch:
  - `phase-1-ji-oddlimit` (Task 7)
  - `phase-1-notations` (Tasks 3 + 6)
  - `phase-1-intervalset` (Task 8)
  - `phase-1-convert-types` (Task 4 + 5)

Or keep one branch and sequence tasks if you prefer fewer merges.

---

If you paste your current `src/core/types.ts` and `src/ji/classify.ts` stubs (or tell me their current shapes), I can convert this plan into **precise Codex/Copilot task prompts** that won’t fight your existing scaffolding.
