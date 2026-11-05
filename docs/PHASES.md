## Phase 0 — Architecture and Guardrails

### Status

- `Completed`

### Objective

- Lock architectural constraints before adding mathematical behavior.
- Ensure exactness, determinism, and layering rules are enforceable at the repository and API boundaries.

### Core Tasks

- Establish and keep the repository skeleton and folder layout consistent with architectural boundaries.
- Implement and keep architectural guard tests that detect layer-boundary violations.
- Enforce dependency boundaries between domains and layers.
- Preserve foundational architecture documents as reference constraints (`ARCHITECTURE.md`, `EXACTNESS.md`, `DETERMINISM.md`).

### Validation / Tests

- Verify invariants for domain separation: exact and approximate domains remain structurally distinct.
- Verify determinism guarantees for boundary and canonicalization-related guards across environments.
- Verify rejection conditions: forbidden cross-layer dependencies and boundary violations are rejected by tests/tooling.

### Exit Criteria

- Layer-boundary violations are blocked by automated checks.
- Exact and approximate domains are structurally separated in code organization and types.
- Public API boundary is locked and protected by guardrails.

## Phase 1 — Exact Rational Substrate and Universal Inputs

### Status

- `Completed`

### Objective

- Provide an exact rational foundation and explicit universal evaluated input path.
- Ensure parsing and classification are strict, canonical, and unambiguous.

### Core Tasks

- Implement BigInt utilities needed for exact arithmetic (including gcd, lcm, normalization).
- Implement canonical `BigRational` behavior and invariants.
- Implement strict rational parsing for integer and fraction forms.
- Implement the universal evaluated container (`ApproxRatio`) and keep it distinct from exact types.
- Implement universal parsing for cents and decimal-ratio notation.
- Define and enforce conversion option types for precision, rounding, and tolerance.
- Implement exact JI odd-limit classification.
- Implement deterministic canonicalization for rational interval sets.

### Validation / Tests

- Verify invariants: rationals are normalized canonically and equivalent values collapse to one canonical form.
- Verify determinism guarantees: identical parsed inputs and interval sets produce identical canonical outputs.
- Verify rejection conditions: malformed numeric notations and ambiguous parse forms are rejected.
- Verify domain-separation conditions: universal evaluated values cannot be treated as exact values implicitly.

### Exit Criteria

- Exact rational operations are stable under automated tests.
- Universal evaluated inputs are explicitly typed and never masquerade as exact.
- Odd-limit classification is correct in exact arithmetic.
- Parsing behavior is strict and unambiguous.

## Phase 2 — Prime Basis, Factorization, and JI Limits

### Status

- `Completed`

### Objective

- Add rigorous prime-based structure for JI through factorization, basis abstractions, monzo conversion, and interval-set generation.
- Ensure all generated and classified JI structures are exact, deterministic, and canonical.

### Core Tasks

- Implement prime generation utilities required by classification and factor workflows.
- Implement BigInt factorization.
- Define and enforce explicit zero/negative handling policy for factorization and related operations.
- Implement prime basis abstraction and basis-bounded validation.
- Implement exact reversible rational-to-monzo and monzo-to-rational conversion.
- Implement prime-limit and prime-subgroup membership classification.
- Keep odd-limit classification integrated with the phase-wide JI classification model.
- Implement interval complexity metrics (support size, exponent bounds).
- Implement deterministic JI interval-set generation by odd limit.
- Implement deterministic JI interval-set generation by prime limit/subgroup and by numerator/denominator bounds.
- Ambiguity note: PLAN specifies a clear zero/negative policy but does not define the policy itself; this phase must document and enforce that policy explicitly.

### Validation / Tests

- Verify invariants: monzo conversions are reversible and preserve exact rational value.
- Verify invariants: basis bounds and subgroup constraints are consistently enforced.
- Verify determinism guarantees: interval classification and generated sets are stable for identical inputs.
- Verify rejection conditions: unsupported basis vectors, out-of-bound exponents, and invalid factorization-domain inputs are rejected per policy.

### Exit Criteria

- Rational intervals can be classified by prime/odd/subgroup constraints rigorously.
- Monzo representation is exact and reversible.
- Generated JI interval sets are deterministic and canonical.

## Phase 3 — Symbolic Interval Expression Layer

### Status

- `Completed`
- Detailed plan: `docs/PHASE_3_PLAN.md`.

### Objective

- Represent interval structure symbolically so interval composition can be manipulated without forced numeric evaluation.
- Provide minimal symbolic constructs required for later conversion, scale, and temperament phases.

### Core Tasks

- Define the minimal `IntervalExpr` union covering rational interval, ED step, multiplicative composition, and powers.
- Implement structural equality semantics for symbolic interval expressions.
- Implement hashing compatible with structural equality.
- Implement period and modulo abstractions for symbolic interval handling.

### Validation / Tests

- Verify invariants: structurally equal expressions compare equal and hash identically.
- Verify invariants: expression composition/power structure preserves symbolic form without implicit evaluation.
- Verify determinism guarantees: expression normalization/equality/hashing outputs are stable across runs and platforms.
- Verify rejection conditions: invalid symbolic constructs are rejected (for example, malformed expression shapes).
- Ambiguity note: PLAN defines a minimal union but does not prescribe canonical simplification depth; tests should enforce only explicitly defined symbolic invariants.

### Exit Criteria

- Generators and periods are representable in symbolic form.
- Interval structure is manipulable symbolically without automatic evaluation.
- Structural equality and hashing are stable and deterministic.

## Phase 4 — Interval Conversion and Evaluation

### Status

- `Completed`

### Objective

- Convert symbolic interval structures to exact or approximate forms through explicit, typed operations.
- Ensure approximation is opt-in and never implicit.

### Core Tasks

- Implement exact conversion paths (including rational/monzo round-trips and ED-step symbolic handling).
- Implement universal evaluation outputs for cents and decimal ratio.
- Implement explicit notation-bridge conversion paths between fraction, decimal-ratio, and cents representations.
- Enforce precision and rounding options during evaluated output generation.
- Implement approximation utilities for nearest-ED fitting.
- Implement constrained rational approximation utilities.
- Require explicit rational-fit constraints for approximate-to-fraction notation conversion.
- Ambiguity note: PLAN requires constrained approximation but does not enumerate full constraint schema; implementation must expose and enforce explicit constraints where defined.

### Validation / Tests

- Verify invariants: exact conversions preserve exact value and remain reversible where required.
- Verify invariants: exact and approximate outputs stay type-separated.
- Verify determinism guarantees: evaluation with identical options (precision/rounding/tolerance inputs) produces identical results.
- Verify rejection conditions: implicit evaluation, silent approximation, invalid option combinations, and missing approximate-to-fraction fit constraints are rejected.

### Exit Criteria

- Evaluation paths are explicit and typed.
- Approximation is never silent.
- Exact and approximate domains remain structurally separated after conversion/evaluation integration.

## Phase 5 — Generators and Scale Construction

### Status

- `Completed`

### Objective

- Build reusable scale-construction primitives from generators, periods, and interval expressions.
- Ensure generated pitch-class orderings are canonical and reproducible.

### Core Tasks

- Implement generator stacking logic.
- Implement period reduction logic.
- Implement scale construction from interval expressions.
- Implement canonical ordering rules for resulting pitch classes.

### Validation / Tests

- Verify invariants: scale members are reduced consistently under period logic.
- Verify invariants: canonical ordering is stable for equivalent construction inputs.
- Verify determinism guarantees: repeated construction from identical inputs yields identical scale outputs.
- Verify rejection conditions: invalid generator/period configurations and structurally invalid construction inputs are rejected.

### Exit Criteria

- Scale construction is reproducible and deterministic.
- Generator-based scale behavior is formalized by implemented rules and checks.

## Phase 6 — Scale Analysis Frameworks (MOS, MV2, MV3, CS)

### Status

- `Planned`

### Objective

- Provide reusable analysis frameworks for scale structure independent of tuning family.
- Support MOS/MV2, MV3, and constant-structure analysis under shared abstractions.

### Core Tasks

- Implement MOS (MV2) detection.
- Implement step-pattern notation output (`aL bs`).
- Implement MV3 detection.
- Implement constant-structure checks.

### Validation / Tests

- Verify invariants: analysis outputs depend on scale structure, not tuning-family-specific assumptions.
- Verify invariants: step-pattern notation is generated in a canonical, consistent format.
- Verify determinism guarantees: identical scale inputs produce identical analysis classifications and notation.
- Verify rejection conditions: malformed or unsupported scale representations for analysis are rejected.

### Exit Criteria

- Scale analysis components are generic and reusable.
- No EDO-specific assumptions are embedded in analysis logic.

## Phase 7 — Equal Divisions (ED / OD / UD)

### Status

- `Planned`

### Objective

- Implement multiplicative, additive, and additive-reciprocal equal-division families as first-class domains.
- Integrate all three with shared scale construction and analysis workflows.

### Core Tasks

- Implement multiplicative equal divisions (ED).
- Implement additive equal divisions (OD).
- Implement additive-reciprocal divisions (UD).
- Integrate ED/OD/UD with generator/scale construction paths.
- Integrate ED/OD/UD with scale-analysis frameworks.

### Validation / Tests

- Verify invariants: each equal-division family preserves its defining mathematical structure and type boundaries.
- Verify invariants: common scale tools accept outputs from all three families through shared interfaces.
- Verify determinism guarantees: equal-division construction and derived scales are stable for identical inputs.
- Verify rejection conditions: cross-family misuse and invalid division parameters are rejected.

### Exit Criteria

- ED, OD, and UD are implemented as first-class domains.
- All three are analyzable with the same scale-analysis toolchain.

## Phase 8 — Temperament and Export

### Status

- `In progress` (2026-11-05)
  - 8A done: exact temperament layer — `temperament/linalg` (Hermite normal form, integer nullspace), `temperament/mapping` (vals, exact patent vals for any rational equave, mapping, canonical form, ET joins, supporting EDOs), `temperament/commas` (comma basis, mapping from commas), `temperament/catalog` (47 temperaments ported from Temperament Lab), and monzo/val/mapping notation in `notations/monzo`.
  - 8B done: `temperament/approx/tuning` — WE, CWE and prime least-squares tunings, tuning maps, prime errors, rank-2 min-generator form. Kept apart from the exact layer; `architecture.test.ts` enforces it.
  - Pending: export (`.scl`, `.kbm`, `.tun`, MTS).

### Objective

- Add temperament mapping and comma handling while keeping temperament symbolic and decoupled from tuning targets.
- Provide deterministic export outputs for supported tuning formats.

### Core Tasks

- Implement temperament mappings.
- Implement comma handling.
- Implement tuning target application.
- Implement export generation for supported formats (including `.scl`, `.kbm`, `.tun`, and other plan-listed outputs).
- Ensure temperament representations remain symbolic through mapping and target application flow.

### Validation / Tests

- Verify invariants: temperament representations remain symbolic and are not conflated with evaluation targets.
- Verify invariants: export content respects canonical/cross-platform formatting constraints.
- Verify determinism guarantees: identical inputs produce byte-stable or semantically identical deterministic exports per format rules.
- Verify rejection conditions: unsupported/export-invalid configurations and malformed temperament inputs are rejected.
- Ambiguity note: PLAN lists formats with "etc."; additional formats beyond explicitly named ones should only be included when formally specified.

### Exit Criteria

- Temperament logic is implemented without conflating symbolic representation and tuning targets.
- Export generation is deterministic and reproducible for supported formats.
