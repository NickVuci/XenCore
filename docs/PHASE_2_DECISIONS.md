# Phase 2 Decision Log

## Purpose

This file tracks Phase 2 decisions that are high-impact for API, determinism, exactness, and downstream phase contracts.

Observed current baseline while preparing this log:

- `docs/PHASE_2_PLAN.md` is present and detailed.
- Phase 2 folders exist, but most files are contract stubs.
- Started implementation found: `src/ji/classify.ts` contains `oddLimitOfBigRational` and currently throws on zero input.

## Step 1 Rubric (What Is Worth Logging)

Log a question if it meets ANY of:

- `A)` changes public API shape or semantics.
- `B)` affects determinism (ordering, hashing, canonicalization).
- `C)` affects exactness boundaries (risk of accidental approximation).
- `D)` creates a contract assumed by later phases (especially IntervalExpr, conversions, scale building, temperament).
- `E)` has multiple plausible options with non-trivial tradeoffs.
- `F)` would be hard to reverse once implemented.

Do not log if it is only:

- internal refactor detail
- naming-only
- easily reversible without breaking tests/contracts
- pure performance optimization that can be deferred safely

## Step 1 Application (Candidate Screening)

| Candidate Question                                                      | A   | B   | C   | D   | E   | F   | Decision   |
| ----------------------------------------------------------------------- | --- | --- | --- | --- | --- | --- | ---------- |
| Factorization domain policy for zero/negative inputs                    |     |     | X   | X   | X   | X   | LOG IT     |
| Prime generation algorithm choice (trial division vs sieve)             |     |     |     |     | X   |     | DO NOT LOG |
| Prime basis ordering/canonical contract                                 | X   | X   |     | X   | X   | X   | LOG IT     |
| Basis-bounded monzo conversion behavior for unsupported primes          | X   | X   | X   | X   | X   | X   | LOG IT     |
| Monzo public representation shape (dense vector vs sparse map)          | X   | X   |     | X   | X   | X   | LOG IT     |
| Prime subgroup membership semantics                                     | X   | X   |     | X   | X   | X   | LOG IT     |
| Interval complexity metric semantics (support size/exponent bounds)     | X   | X   |     | X   | X   | X   | LOG IT     |
| Generated JI interval-set canonical ordering/dedup tie-breaks           | X   | X   |     | X   | X   | X   | LOG IT     |
| Generation-bound semantics (inclusive/exclusive for num/den and limits) | X   | X   |     | X   | X   | X   | LOG IT     |
| Internal helper/function naming inside Phase 2 modules                  |     |     |     |     |     |     | DO NOT LOG |

## Resolution Policy

- Resolutions must be recorded in this file by updating the matching `D2-XX` entry.
- Each resolution must include linked commit(s) that implemented the choice.
- Resolutions must not violate `docs/ARCHITECTURE.md`, `docs/EXACTNESS.md`, or `docs/DETERMINISM.md`.
- If a proposed resolution would violate those docs, the decision stays `Deferred` until constraints are updated explicitly.

## Phase 2 Decision TODO and Resolution Plan

### TODO (Open decision closures required)

- [x] `D2-02` Prime basis ordering contract
- [x] `D2-04` Monzo representation shape
- [x] `D2-05` Prime subgroup membership semantics
- [x] `D2-06` Complexity metric semantics
- [x] `D2-07` Canonical JI set ordering and dedup
- [x] `D2-08` Generation bound inclusivity contract

### Resolution Plan (apply to each `D2-XX` above)

1. Re-state the exact contract boundary in API terms (inputs, outputs, errors, invariants).
2. Evaluate each listed option against determinism, exactness, and reversibility risk.
3. Select one canonical default behavior; make alternatives explicit APIs/modes if needed.
4. Record decision text, current status, implementation policy, and tests/invariants in this file.
5. Implement impacted modules and add linked commit(s) in the matching decision entry.

### Subphase Implementation Timing (Phase 2A-2D)

| Decision                                      | Subphase | Timing in Subphase                             | Rationale                                                                                         |
| --------------------------------------------- | -------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `D2-01` Factorization domain policy           | 2A       | First task in 2A                               | Gates all factorization and downstream classification semantics.                                  |
| `D2-02` Prime basis ordering contract         | 2B       | First task in 2B                               | Basis canonicality must be fixed before monzo coordinate meaning is stable.                       |
| `D2-04` Monzo representation shape            | 2B       | Immediately after D2-02                        | Public monzo type and equality/hash authority must be fixed before conversion APIs are finalized. |
| `D2-03` Basis-bounded conversion semantics    | 2B       | After D2-02/D2-04, before conversion freeze    | Conversion behavior depends on canonical basis + monzo contract.                                  |
| `D2-05` Prime subgroup membership semantics   | 2C       | First task in 2C                               | Integrated classification needs subgroup membership semantics defined up front.                   |
| `D2-06` Complexity metric semantics           | 2C       | After D2-05 (or parallel once types are fixed) | Complexity outputs are part of the same classification contract surface.                          |
| `D2-08` Generation bound inclusivity contract | 2D       | First task in 2D                               | Generator boundary semantics must be fixed before implementing set filters.                       |
| `D2-07` Canonical JI set ordering and dedup   | 2D       | Final task in 2D                               | Canonical ordering/dedup should finalize generation behavior once constraints are stable.         |

Recommended cross-subphase sequence:

1. `D2-01`
2. `D2-02`
3. `D2-04`
4. `D2-03`
5. `D2-05`
6. `D2-06`
7. `D2-08`
8. `D2-07`

## Logged Decisions

## D2-01 — Factorization Domain Policy

### Question

What is the exact policy for factorization inputs at or below zero (0, negatives), and how is sign handled relative to interval semantics (interval ratios are strictly positive)?

### Why this matters

- Prime factorization and monzo construction require a well-defined, exact domain; 0 has no prime factorization.
- Determinism requires a single, stable acceptance/rejection rule across all factorization entry points.
- Phase 2 (basis/monzo, subgroup checks, prime-limit classification, JI set generation) depends on consistent factorization semantics.

### Decision

- **Factorization domain for integer factorization utilities:** inputs must be **strictly positive** integers.
  - `n <= 0` is a **domain error**.

- **Interval domain:** intervals are **strictly positive** ratios; therefore negative rationals are **invalid as intervals** and must be rejected at the interval-construction/parsing layer.
- Any handling of sign (e.g., for generic integer utilities outside “interval semantics”) must be **explicitly modeled** in separate APIs and must never leak into monzo/interval classification.

### Options (for integer factorization utilities)

1. **Reject `n <= 0`** at factorization entry points (strictly positive domain). **Chosen**
2. Accept negatives by factoring `abs(n)` and returning sign separately; still reject 0. (Allowed only in a separate _explicit_ helper, not the main factor API.)
3. Accept 0 using a sentinel factorization form. ❌ Rejected (no canonical prime-exponent representation; risks downstream ambiguity).

### Constraints

- Must preserve exact symbolic semantics with no evaluator/tolerance dependency (`EXACTNESS.md`).
- Must provide explicit rejection conditions for invalid factorization-domain inputs (`PHASE_2_PLAN.md`).
- Must be deterministic and canonical across environments (`DETERMINISM.md`).
- Must remain consistent with the interval-domain invariant: interval ratios are strictly **> 0**.

### Current Status

**Resolved**

### Temporary Policy

Not applicable (resolved).
Implementation policy:

- `factor(n)` **throws** for `n <= 0`.
- Any “signed factorization” (if needed) must be a separate, explicitly named API (e.g., `factorSigned(n): { sign: -1|1; factors: ... }`) and must not be used by interval/monzo code paths.

### Impacts

- `src/basis/factor.ts`
- `src/basis/primes.ts`
- `src/ji/classify.ts`
- `src/ji/ generate.ts`

### Tests / Invariants to enforce

- `factor(1)` returns empty factor list/map (canonical identity).
- `factor(0)` throws a domain error.
- `factor(-n)` throws a domain error (main API).
- Interval constructors/parsers reject negative ratios before factorization is invoked.

## D2-02 — Prime Basis Ordering Contract

### Question

How is prime basis ordering defined and enforced canonically (including any extension behavior), so monzo coordinates remain stable and reversible?

### Why this matters

- Basis order is part of monzo meaning and public API semantics.
- Ordering drift would break determinism and reversibility.
- Later symbolic and conversion phases will assume stable coordinate meaning.

### Options

1. Require strictly ascending prime order and reject non-canonical basis definitions.
2. Accept arbitrary declared order as semantic truth.

### Decision

- Prime bases are canonical only when they are **strictly ascending**, **unique**, and each element is prime.
- Public constructors/parsers for `PrimeBasis` must reject:
  - non-ascending sequences,
  - duplicates,
  - non-prime values.
- Extension/merge operations must preserve canonical ascending order and uniqueness.
- Equality/hash/canonicalization of basis objects assume this canonical shape and must not normalize silently at comparison time.

### Chosen Option

1. **Require strictly ascending prime order and reject non-canonical basis definitions.** **Chosen**

### Constraints

- Canonicalization and ordering must be deterministic (`docs/DETERMINISM.md`).
- Basis semantics must be explicit invariants, not implicit convention (`docs/PHASE_2_PLAN.md`).
- Exact-side APIs must avoid approximation-side dependencies (`docs/ARCHITECTURE.md`).

### Current Status

**Resolved**

### Temporary Policy

Not applicable (resolved).
Implementation policy:

- Validate basis canonicality at creation boundaries.
- Keep ordering canonical by construction (not by late normalization).

### Impacts

- `src/basis/basis.ts`
- `src/basis/primes.ts`
- `src/convert/exact/rational.ts`
- `src/ji/types.ts`

### Tests / Invariants to enforce

- `[2,3,5,7]` is accepted.
- `[3,2,5]` is rejected.
- `[2,3,3,5]` is rejected.
- Any conversion/classification path consuming a `PrimeBasis` can assume canonical index meaning.

## D2-03 — Basis-Bounded Conversion Semantics

### Question

When converting a **positive rational interval** to a **monzo** under a declared `PrimeBasis`, what must happen if the ratio contains primes not present in the basis?

Specifically:

- Should conversion **reject** (basis-bounded), or
- Should conversion **extend** the basis (and if so, how explicitly)?

### Why this matters

- This defines a **public semantic contract**: users must be able to predict whether conversion succeeds or fails.
- Silent basis expansion changes the effective coordinate system and can violate **determinism expectations** (ordering, hashing, canonicalization).
- Phase 4 exact conversion behavior and any later symbolic interval algebra depend on a stable meaning of “monzo in basis B.”

### Options

1. **Strict bounded mode (reject):** reject if any prime factor is outside the declared basis.
2. **Implicit auto-extend:** deterministically extend basis and proceed (no error).
3. **Two explicit APIs/modes:** default strict bounded mode, plus a separate opt-in path that returns an extended basis explicitly. **Chosen**

### Decision

- The default conversion **MUST be basis-bounded**:
  - `toMonzoInBasis(ratio, basis)` **throws** if the ratio contains any prime not in `basis`.
  - There must be **no silent expansion**, **no padding**, and **no implicit fallback** in the default conversion path.
- Basis expansion, if supported, **MUST be explicit** and must not mutate or silently widen the caller’s basis:
  - Provide a separate API or mode that returns the chosen/extended basis alongside the monzo, e.g.:
    - `toMonzoWithExtendedBasis(ratio, basis) -> { basis: PrimeBasis; monzo: Monzo }`
    - or `basis.extendToInclude(ratio) -> PrimeBasis` used before strict conversion.
- A third convenience API is permitted (optional) for the question “what is the monzo of this ratio?”:
  - `toMonzoAutoBasis(ratio) -> { basis: PrimeBasis; monzo: Monzo }`
  - The basis chosen by this function must be deterministic (e.g., all primes in the factorization, sorted ascending).

### Constraints

- No silent approximation or implicit fallback (`docs/EXACTNESS.md`).
- Out-of-basis primes must be rejected deterministically for strict conversion (`docs/PHASE_2_PLAN.md`).
- Exact conversion modules must remain evaluator-free (`docs/ARCHITECTURE.md`).
- Must preserve determinism and canonical behavior for hashing/canonicalization (`docs/DETERMINISM.md`).

### Current Status

**Resolved**

### Temporary Policy

Not applicable (resolved).  
Implementation policy:

- Implement strict reject behavior as the default.
- Any basis extension behavior must be a separate, explicitly typed API that returns the basis it used (no silent mutation).

### Impacts

- `src/basis/basis.ts`
- `src/convert/exact/rational.ts`
- `src/ji/classify.ts`

### Tests / Invariants to enforce

- **Strict rejection:**
  - With `basis = [2,3,5]`, converting `7/4` to monzo **throws** (prime 7 missing).
- **Success in sufficient basis:**
  - With `basis = [2,3,5,7]`, converting `7/4` succeeds with monzo `[-2, 0, 0, 1]` (basis order is canonical).
- **No silent widening:**
  - Calling strict conversion must not alter `basis` or change its identity/contents.
- **Explicit extension path (if implemented):**
  - `toMonzoWithExtendedBasis(7/4, [2,3,5])` returns basis including 7 and the correct monzo, with deterministic prime ordering.

## D2-04 - Monzo Representation Shape

### Question

What is the canonical public monzo shape (fixed-length dense vector vs sparse prime-exponent map), and which shape is authoritative for equality/hash/canonicalization?

### Why this matters

- This is a public type/API decision.
- Representation affects deterministic ordering and hashing behavior.
- Hard to reverse once Phase 3+ structures depend on one shape.

### Options

1. Dense basis-indexed vector as canonical public form.
2. Sparse prime-exponent map as canonical public form.
3. Canonical one form internally, expose the other as explicit adapter API.

### Decision

- Canonical monzo semantics are basis-indexed and deterministic; the authoritative canonical form is a **dense basis-indexed exponent vector**.
- Sparse representations are supported only as explicit adapter forms, never as an implicit alternate equality/hash authority.
- Equality/hash/canonicalization for monzos must use `(basis, denseExponentVector)` structural semantics.

### Chosen Option

3. **Canonical one form internally, expose the other as explicit adapter API.** **Chosen**
   Canonical form selected: **dense basis-indexed vector**.

### Constraints

- Stable hashing must be structural and platform-invariant (`docs/DETERMINISM.md`).
- Exact representation must stay symbolic/algebraic (`docs/EXACTNESS.md`).
- Public API should remain centralized via stable exports (`docs/ARCHITECTURE.md`).

### Current Status

**Resolved**

### Temporary Policy

Not applicable (resolved).
Implementation policy:

- `Monzo` public exact representation remains dense and basis-indexed.
- Add/keep explicit helpers for sparse-map interop (e.g., `toSparseMonzo`, `fromSparseMonzo`) with strict validation.

### Impacts

- `src/ji/types.ts`
- `src/core/hash.ts`
- `src/convert/exact/rational.ts`

### Tests / Invariants to enforce

- Dense vectors with identical basis and coordinates compare equal and hash equal.
- Sparse interop round-trip preserves canonical dense form exactly.
- Hash/canonicalization never depends on map insertion order.

## D2-05 - Prime Subgroup Membership Semantics

### Question

How exactly is subgroup membership defined against basis and factorization results (required prime set, exponent allowances, and rejection rules)?

### Why this matters

- Subgroup classification is a Phase 2 deliverable and public semantic contract.
- Inconsistent subgroup semantics break determinism and set generation correctness.
- Later temperament and symbolic layers depend on stable subgroup meaning.

### Options

1. Membership requires all used primes in declared subgroup; any external prime rejects.
2. Membership allows external primes if exponent is zero after canonicalization.
3. Multi-tier API: strict subgroup membership and weaker compatibility predicates.

### Decision

- Canonical subgroup membership is **strict**:
  - an interval is in subgroup `S` iff every prime with non-zero exponent is in `S`.
  - any prime outside `S` with non-zero exponent causes rejection (`false` or deterministic domain error for invalid inputs).
- A weaker compatibility notion is allowed only as separately named API predicates; it must not be conflated with strict membership.

### Chosen Option

3. **Multi-tier API: strict subgroup membership and weaker compatibility predicates.** **Chosen**
   Default exported membership predicate is the strict one.

### Constraints

- Subgroup semantics must derive from the same exact prime-structure model as factorization/conversion (`docs/PHASE_2_PLAN.md`).
- No evaluator/tolerance-driven shortcuts in exact classification (`docs/EXACTNESS.md`).
- Classification outcomes must be deterministic for identical inputs (`docs/DETERMINISM.md`).

### Current Status

**Resolved**

### Temporary Policy

Not applicable (resolved).
Implementation policy:

- Ship strict membership predicate first.
- Add weaker predicates only behind explicit names and docs (no overload ambiguity).

### Impacts

- `src/ji/classify.ts`
- `src/ji/types.ts`
- `src/basis/basis.ts`

### Tests / Invariants to enforce

- For subgroup `[2,3,5]`, `45/32` is a member; `7/4` is not.
- Membership results are invariant under equivalent reduced rational forms.
- If weaker predicates are added, they cannot change strict membership results.

## D2-06 - Complexity Metric Semantics

### Question

How are Phase 2 complexity metrics defined exactly (support size and exponent bounds, including sign handling and bound aggregation)?

### Why this matters

- Complexity outputs become API contracts consumed by later analysis workflows.
- Ambiguous definitions produce nondeterministic classification boundaries.
- Reversing metric semantics later would break downstream assumptions/tests.

### Options

1. Support size = count of non-zero exponents; exponent bound = max absolute exponent.
2. Separate numerator/denominator exponent bounds.
3. Provide both metrics with explicit names and no implicit default.

### Decision

- Complexity APIs expose both:
  - aggregate bound: `maxAbsExponent`,
  - directional bounds: `maxNumeratorExponent`, `maxDenominatorExponent`,
  - plus `supportSize` (count of non-zero prime exponents).
- No ambiguous unlabeled `bound` field is allowed in public exact complexity APIs.

### Chosen Option

3. **Provide both metrics with explicit names and no implicit default.** **Chosen**

### Constraints

- Metrics must remain exact in exact complexity paths (`docs/ARCHITECTURE.md`, `docs/EXACTNESS.md`).
- Classification and metric outcomes must be deterministic (`docs/DETERMINISM.md`).
- Phase 2 scope includes support size and exponent bounds from exact prime structure (`docs/PHASE_2_PLAN.md`).

### Current Status

**Resolved**

### Temporary Policy

Not applicable (resolved).
Implementation policy:

- Type definitions require explicit field names for all bound variants.
- Any request surface that asks for generic "bound" must be rejected as underspecified.

### Impacts

- `src/complexity/exact.ts`
- `src/complexity/types.ts`
- `src/ji/classify.ts`

### Tests / Invariants to enforce

- `supportSize` counts only non-zero exponents.
- `maxAbsExponent = max(maxNumeratorExponent, maxDenominatorExponent)`.
- Equivalent intervals produce identical complexity metrics.

## D2-07 - Canonical JI Set Ordering and Dedup

### Question

What canonical ordering and deduplication tie-break rules are used for generated JI interval sets across odd-limit, prime/subgroup, and num/den-bound generation modes?

### Why this matters

- Direct determinism requirement for generated sets.
- Canonical set behavior affects hashing, caching, and reproducible outputs.
- Later scale-building and conversion phases will depend on stable interval-set order.

### Options

1. Canonicalize by exact structural key with deterministic tie-break cascade.
2. Canonicalize by evaluated numeric order.
3. Support both orders as explicit modes, with one canonical default.

### Decision

- Canonical exact generation order is structural with deterministic tie-breaks.
- Dedup is structural/canonical-form based, not evaluator-result based.
- Numeric/evaluated ordering is permitted only as an explicit non-canonical presentation mode and must not be the default for exact generators.

### Chosen Option

3. **Support both orders as explicit modes, with one canonical default.** **Chosen**
   Canonical default for exact generation: **structural ordering**.

### Constraints

- Canonicalization must be structural and deterministic, not runtime-order dependent (`docs/DETERMINISM.md`).
- Exact workflows must not rely on evaluator-based ordering unless explicitly approximate (`docs/EXACTNESS.md`).
- Generated outputs must be canonical with stable dedup/order (`docs/PHASE_2_PLAN.md`).

### Current Status

**Resolved**

### Temporary Policy

Not applicable (resolved).
Implementation policy:

- Exact set generators return structural canonical order by default.
- Any numeric sort mode must be explicitly requested and documented as presentation-only.

### Impacts

- `src/ji/generate.ts`
- `src/ji/sets.ts`
- `src/core/intervalSet.ts`

### Tests / Invariants to enforce

- Repeated runs produce identical set order and dedup results.
- Dedup output is independent of insertion order.
- Numeric ordering mode (if used) does not alter canonical membership/dedup identity.

## D2-08 - Generation Bound Inclusivity Contract

### Question

For generator constraints (odd limit, prime limit, numerator/denominator bounds), are bounds inclusive or exclusive, and are they applied before or after canonical reduction?

### Why this matters

- Changes generated-set semantics and public API behavior.
- Impacts determinism because boundary treatment changes membership at edges.
- Later phases will assume stable generator contract semantics.

### Options

1. Inclusive bounds applied after canonical reduction.
2. Inclusive bounds applied before reduction.
3. Explicit per-bound mode flags with a deterministic default.

### Decision

- Bounds are **inclusive** and are applied **after canonical reduction**.
- Canonical reduction occurs before testing odd limit, prime limit, and numerator/denominator constraints.
- Per-bound mode flags are not part of the Phase 2 canonical contract; if added later, defaults must remain backward-compatible with this rule.

### Chosen Option

1. **Inclusive bounds applied after canonical reduction.** **Chosen**

### Constraints

- Repeated identical inputs must produce identical generated sets (`docs/DETERMINISM.md`).
- Generation constraints must be enforced exactly from structural data (`docs/PHASE_2_PLAN.md`).
- No hidden approximate filtering in exact generation paths (`docs/EXACTNESS.md`).

### Current Status

**Resolved**

### Temporary Policy

Not applicable (resolved).
Implementation policy:

- Normalize interval ratios to canonical reduced form first.
- Apply inclusive checks on the reduced structural representation.

### Impacts

- `src/ji/generate.ts`
- `src/ji/sets.ts`
- `src/ji/types.ts`

### Tests / Invariants to enforce

- Edge values equal to bounds are included.
- Equivalent unreduced/reduced inputs produce identical inclusion outcomes.
- Prime-limit and odd-limit checks are evaluated on reduced form only.
