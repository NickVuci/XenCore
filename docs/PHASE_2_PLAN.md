> **Historical.** This is the original xen-tune-core math library plan. Its design rules (exactness, determinism, symbolic before evaluated) still apply; its phases and status do not. Current status: [ROADMAP.md](ROADMAP.md). Overall plan: the platform [master plan](https://github.com/NickVuci/IntroToXen/blob/main/PROJECT_GUIDE.md).

# Phase 2 — Prime Basis, Factorization, and JI Structure

## Phase Goal
- Phase 2 enables exact, deterministic prime-structured representation and classification of just-intonation intervals, including reversible monzo mapping and deterministic JI interval-set generation, which Phase 1 could not provide.

## Scope Boundaries
- Includes exact prime generation utilities needed by classification and factor workflows.
- Includes exact BigInt factorization with an explicit, enforced zero/negative input policy.
- Includes prime basis abstraction and basis-bounded validation.
- Includes exact reversible rational-to-monzo and monzo-to-rational conversion.
- Includes integrated JI classification by odd limit, prime limit, and prime subgroup membership.
- Includes interval complexity metrics: support size and exponent bounds.
- Includes deterministic canonical JI interval-set generation by odd limit, prime limit/subgroup, and numerator/denominator bounds.
- Does not include evaluator-driven or tolerance-driven behavior.
- Does not include universal/approximate conversion outputs.
- Does not include symbolic interval-expression design work from Phase 3.
- Does not include scale construction, scale analysis (MOS/MV2/MV3/CS), equal divisions, temperament, or export.
## Decision Integration (Resolved)

This phase plan is now governed by the resolved decision log in docs/PHASE_2_DECISIONS.md.
The following decisions are mandatory implementation constraints:

- D2-01: Factorization domain is strictly positive; reject n <= 0.
- D2-02: Prime basis must be canonical (strict ascending, unique, prime-only).
- D2-03: Rational-to-monzo default is strict basis-bounded rejection; extension is explicit-only.
- D2-04: Canonical monzo form is dense basis-indexed vector; sparse shape is adapter-only.
- D2-05: Subgroup membership is strict by used-prime set.
- D2-06: Complexity API exposes explicit fields: supportSize, maxAbsExponent, maxNumeratorExponent, maxDenominatorExponent.
- D2-07: Exact JI set canonicalization uses structural dedup plus deterministic ordering by default; numeric order is explicit presentation mode.
- D2-08: Generation bounds are inclusive and enforced after canonical reduction.

## Decision Timing (Subphase Sequencing)

1. 2A: D2-01
2. 2B: D2-02, D2-04, then D2-03
3. 2C: D2-05, D2-06
4. 2D: D2-08, then D2-07

## Current Phase 2 Status

- 2A implemented: prime utilities plus positive-domain factorization policy.
- 2B implemented: canonical prime basis, dense monzo representation, strict and explicit conversion modes, exact reverse conversion.
- 2C implemented: odd/prime/subgroup classification and explicit exact complexity metrics.
- 2D implemented: deterministic exact JI generation, inclusive post-reduction bounds, structural canonical set normalization, explicit numeric ordering mode.

## Conceptual Foundations
- Prime factorization of rational intervals:
  - A rational interval is treated as an exact ratio of integers whose numerator and denominator decompose into prime powers.
  - Classification and generation rules operate on this symbolic prime structure, not on floating-point approximations.
- Prime basis and basis-bounded representations:
  - A prime basis defines the ordered prime coordinate system for interval structure.
  - Basis-bounded operations must reject intervals or vectors requiring unsupported primes.
- Monzos / prime exponent vectors:
  - A monzo is the exponent vector of a rational interval relative to an explicit prime basis.
  - Rational-to-monzo and monzo-to-rational must be exact inverses when basis constraints are satisfied.
- Prime limit, odd limit, and prime subgroups:
  - Prime limit constrains the largest prime factor participating in interval structure.
  - Odd limit remains part of JI classification and must stay integrated with prime-based classification.
  - Prime subgroup membership constrains intervals to a declared prime set/subspace.
- Why these concepts must be exact and symbolic:
  - Phase 2 introduces structural JI truth, so all rules must be expressed in exact arithmetic and canonical symbolic forms.
  - Deterministic reproducibility requires canonical ordering, stable classification outcomes, and explicit rejection for out-of-domain inputs.

## Subphases / Work Blocks

### Subphase 2A — Prime Utilities and Factorization

#### Objective
- Establish exact prime and factorization primitives that all later Phase 2 classification and conversion workflows depend on.

#### Core Concepts
- Prime sequence generation for bounded classification/generation workflows.
- Exact integer factorization for BigInt inputs.
- Domain policy for zero and negative inputs in factorization-related operations.

#### Expected Deliverables
- Prime utility capability sufficient for deterministic bounded workflows.
- Factorization capability that yields exact prime-exponent structure.
- Enforced factorization-domain policy for invalid or undefined inputs.

#### Validation & Invariants
- Factorization outputs must multiply back to the original magnitude exactly.
- Prime factors must be canonical, deterministic, and free of approximation.
- Zero/negative handling must be explicit and consistently enforced across all factorization entry points.
- Rejection conditions must include invalid factorization-domain inputs per the declared policy.

#### Completion Criteria
- Prime and factorization primitives are exact, deterministic, and stable under repeated identical inputs.
- The zero/negative policy is documented and enforced, not inferred.

#### Open Design Question
- Resolved by D2-01: factorization domain is strictly positive and enforced at all entry points.

### Subphase 2B — Prime Basis and Monzo Mapping

#### Objective
- Define basis-governed structural representation and exact reversible mapping between rational intervals and monzo vectors.

#### Core Concepts
- Ordered prime basis as the coordinate frame for monzos.
- Basis-bounded validity rules.
- Exact rational <-> monzo reversibility under explicit basis constraints.

#### Expected Deliverables
- Basis abstraction with explicit membership/bounds semantics.
- Monzo representation capability tied to declared basis order.
- Bidirectional exact conversion capability between rationals and monzos.

#### Validation & Invariants
- Rational-to-monzo-to-rational must preserve exact value with no loss.
- Monzo-to-rational-to-monzo must preserve canonical vector semantics for the same basis.
- Unsupported basis vectors and out-of-bound exponents must be rejected deterministically.
- APIs must not perform implicit approximation or evaluator-based fallback.

#### Completion Criteria
- Basis constraints are enforceable and testable.
- Monzo mapping is exact, reversible, and deterministic for valid domain inputs.

### Subphase 2C — Integrated JI Classification

#### Objective
- Provide a unified exact classification model that combines odd-limit, prime-limit, subgroup membership, and interval complexity metrics.

#### Core Concepts
- Odd limit as existing exact classification integrated into the full Phase 2 model.
- Prime-limit and prime-subgroup constraints as first-class classification dimensions.
- Complexity metrics from prime exponent structure (support size, exponent bounds).

#### Expected Deliverables
- Unified classification capability for prime/odd/subgroup constraints.
- Complexity classification capability derived from exact structural data.
- Coherent classification semantics that are basis-aware where required.

#### Validation & Invariants
- Classification outcomes must be deterministic for identical inputs.
- Odd-limit behavior must remain exact and consistent with existing Phase 1 behavior.
- Prime-limit and subgroup results must agree with factorization and basis constraints.
- Unsupported basis/subgroup constraints and invalid factorization-derived inputs must be rejected.

#### Completion Criteria
- All classification dimensions are internally consistent and exact.
- Existing odd-limit functionality remains valid within the integrated model.

### Subphase 2D — Deterministic JI Interval-Set Generation

#### Objective
- Generate canonical JI interval sets deterministically under Phase 2 classification constraints.

#### Core Concepts
- Constraint-driven set generation by odd limit.
- Constraint-driven set generation by prime limit/subgroup.
- Constraint-driven set generation by numerator/denominator bounds.

#### Expected Deliverables
- Deterministic generation capability for each required constraint family.
- Canonical set normalization semantics for generated outputs.
- Deduplication and stable ordering behavior for structurally equivalent intervals.

#### Validation & Invariants
- Identical generation inputs must produce identical canonical sets across environments.
- Generated intervals must satisfy declared odd/prime/subgroup/numerator/denominator constraints exactly.
- Canonicalization must remove structural duplicates deterministically.
- Invalid generator parameterizations or out-of-domain constraints must be rejected explicitly.

#### Completion Criteria
- Required generation modes produce exact, canonical, reproducible JI sets.
- Generation behavior is stable under repeated runs and input ordering variations.

## Interactions With Other Phases
- Phase 2 builds on Phase 1 by consuming canonical `BigRational` behavior, strict parsing results, existing exact odd-limit classification, and deterministic rational set foundations.
- Once Phase 2 is complete, Phase 3 can assume exact, basis-aware JI structural primitives exist and that prime/monzo/classification/set semantics are deterministic and canonical without evaluator dependence.

## Risks & Design Constraints
- Risk: factorization cost and boundary behavior can create inconsistent classification outcomes.
- Constraint: factorization-domain policy must be explicit, deterministic, and enforced at all entry points.
- Risk: basis extension or ordering drift can break monzo reversibility and determinism.
- Constraint: basis order and bounds semantics must be explicit invariants, never implicit conventions.
- Risk: subgroup membership semantics can diverge from factorization or basis rules.
- Constraint: subgroup classification must be derived from the same exact prime-structure model used for conversion and factorization.
- Risk: generator workflows can become nondeterministic through unstable ordering or deduplication.
- Constraint: canonical set ordering and deduplication rules must be stable and structural, never identity-based.
- Risk: approximation can leak into exact workflows via convenience conversions.
- Constraint: Phase 2 exact APIs must not depend on evaluator/tolerance behavior and must reject implicit approximation.

## Phase 2 Exit Criteria
- Prime generation and BigInt factorization are implemented with exact deterministic behavior.
- A documented and enforced zero/negative factorization policy exists and is consistently applied.
- Prime basis abstraction and basis-bounded validation are implemented and enforced.
- Rational <-> monzo conversion is exact, reversible, and deterministic under basis constraints.
- JI classification supports odd limit, prime limit, and prime subgroup membership in one coherent exact model.
- Interval complexity metrics (support size, exponent bounds) are available from exact prime-structure data.
- Deterministic canonical JI interval-set generation works for odd limit, prime limit/subgroup, and numerator/denominator bounds.
- Rejection conditions for unsupported basis vectors, out-of-bound exponents, and invalid factorization-domain inputs are explicit and enforced.
- Phase 2 outputs preserve exactness, determinism, and canonicalization guarantees required by the project constitution.
