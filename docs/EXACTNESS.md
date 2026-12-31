# Exactness and Approximation

## Purpose
Exactness and approximation are foundational in xenharmonic interval work because the same interval may be handled as a symbolic structure or as an evaluated number. This library must preserve that distinction as a structural contract across modules.

The repository architecture must enforce this boundary through layer separation (`src/core`, `src/eval`, `src/convert/exact`, `src/convert/universal`, `src/convert/approx`) and guard tests (`architecture.test.ts`).

## Definitions: Exact vs Approximate
An exact operation must be symbolic or algebraic and must not perform numeric evaluation.

An approximate operation must perform numeric evaluation and may include tolerances, finite precision, or rounding.

Approximation must never be implicit. Any path that evaluates to numeric form must be explicit in API and layer.

## Interval Representation Categories
### A) Exact rational representations
Exact rational representations include fraction-based forms and prime-vector/monzo forms.

Prime-vector/monzo forms are basis-dependent and must be interpreted against an explicit basis contract.

Reducibility and factorability are required concerns for exact rational forms because `src/basis/factor.ts` and `src/basis/primes.ts` exist as dedicated basis contracts.

Uncertainty: the repository does not yet define the canonical reduction rules or factorability constraints in code-level contracts.

### B) Symbolic interval families
Symbolic interval families include ED-step notation in the form `period^(k/N)`.

ED-step notation may be structurally exact as notation even when a later evaluation yields a non-rational numeric value.

ED-step notation must not be interpreted as inherently irrational.

Uncertainty: the repository does not yet define full ED-step canonicalization semantics.

### C) Universal evaluated representations
Universal evaluated representations include cents and decimal ratio.

These forms are evaluator-based in this repository structure (`src/convert/universal/cents.ts`, `src/convert/universal/decimalRatio.ts`) and are precision-dependent.

These outputs must be treated as approximate results.

## Conversion Regimes
### A) Exact conversions (`convert/exact`)
Exact conversions may convert among exact symbolic/rational families handled by `src/convert/exact`.

Exact conversions must not invoke evaluator logic and must not depend on `src/eval`.

Exact conversions must not silently produce approximate numeric artifacts.

Uncertainty: the repository does not yet define the complete admissible exact-to-exact conversion matrix.

### B) Universal evaluated conversions (`convert/universal`)
Universal conversions target cents and decimal ratio.

Universal conversions must require an evaluator context plus explicit precision and rounding policy.

Universal conversions must always produce approximate values.

Uncertainty: evaluator parameter shape, precision units, and rounding mode enum are not yet defined in `src/eval` and `src/convert/universal` contracts.

### C) Cross-family approximations (`convert/approx`)
Cross-family approximations include nearest ED-step fitting and constrained rational fitting (`src/convert/approx/edFit.ts`, `src/convert/approx/rationalFit.ts`).

Cross-family approximation APIs must require explicit tolerance and search constraints.

Cross-family approximation outputs must be marked approximate.

Uncertainty: concrete tolerance fields and search parameter names are not yet defined in `src/convert/approx` contracts.

## ApproxRatio Concept
Approximate numeric values require a distinct representation so approximate results are never conflated with exact symbolic/rational structures.

At contract level, an `ApproxRatio`-class concept must carry:
- provenance/source metadata (for example: derived from cents evaluation, decimal-ratio parse, or fit procedure)
- precision and rounding metadata used to produce the value

`ApproxRatio` must never be silently treated as exact.

Uncertainty: the concrete `ApproxRatio` type and field names are not yet defined in `src/convert/types.ts`.

## Evaluator Quarantine
An evaluator in this library is the evaluation boundary represented by `src/eval` and consumed only by layers that are allowed to compute numeric values.

Layers that may use evaluators:
- `src/eval`
- `src/convert/universal`
- `src/convert/approx`

Layers that must never see evaluators:
- `src/core`
- `src/convert/exact`

Evaluator access is an architectural boundary, not a style guideline.

## Order
`compareIntervalValues` is exact. When every prime of the quotient points the same way, the sign is known from the exponents alone. Otherwise a binary64 sum of logarithms decides, but only when it is outside a bound on all of its own rounding, so the answer is certain and the same everywhere. What is closer than that is settled by whole numbers, or refused when those would be too large. Until December 2026 everything went that way, and a generator of 116.647¢ was refused.

## Precision and Rounding Policy
All universal outputs must specify precision and rounding.

String outputs should be preferred over JavaScript `number` when publishing universal numeric results, to preserve deterministic rendered precision and avoid implicit binary floating-point formatting drift.

There must be no global precision defaults and no silent coercions from exact to approximate representations.

Uncertainty: repository contracts do not yet define exact string format rules, decimal places policy, or accepted rounding modes.

## Explicit Non-Assumptions
ED-step notation does not imply irrationality.

Decimal ratio notation does not imply exact rationality.

Cents are defined relative to base-2 logarithmic octave reference.

Exactness is determined by structure and conversion regime, not by notation choice alone.