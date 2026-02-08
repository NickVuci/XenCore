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
| Candidate Question | A | B | C | D | E | F | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Factorization domain policy for zero/negative inputs |  |  | X | X | X | X | LOG IT |
| Prime generation algorithm choice (trial division vs sieve) |  |  |  |  | X |  | DO NOT LOG |
| Prime basis ordering/canonical contract | X | X |  | X | X | X | LOG IT |
| Basis-bounded monzo conversion behavior for unsupported primes | X | X | X | X | X | X | LOG IT |
| Monzo public representation shape (dense vector vs sparse map) | X | X |  | X | X | X | LOG IT |
| Prime subgroup membership semantics | X | X |  | X | X | X | LOG IT |
| Interval complexity metric semantics (support size/exponent bounds) | X | X |  | X | X | X | LOG IT |
| Generated JI interval-set canonical ordering/dedup tie-breaks | X | X |  | X | X | X | LOG IT |
| Generation-bound semantics (inclusive/exclusive for num/den and limits) | X | X |  | X | X | X | LOG IT |
| Internal helper/function naming inside Phase 2 modules |  |  |  |  |  |  | DO NOT LOG |

## Resolution Policy
- Resolutions must be recorded in this file by updating the matching `D2-XX` entry.
- Each resolution must include linked commit(s) that implemented the choice.
- Resolutions must not violate `docs/ARCHITECTURE.md`, `docs/EXACTNESS.md`, or `docs/DETERMINISM.md`.
- If a proposed resolution would violate those docs, the decision stays `Deferred` until constraints are updated explicitly.

## Logged Decisions

## D2-01 — Factorization Domain Policy

### Question
What is the exact policy for factorization inputs at and below zero (`0`, negatives), and how is sign handled separately from prime exponents?

### Why this matters
- Exactness requires explicit domain boundaries and no implicit coercions.
- Deterministic behavior requires one stable rejection/acceptance rule across all entry points.
- Phase 2B/2C/2D depend on factorization semantics for monzos, subgroup checks, and generation.

### Options
1. Accept positive magnitudes only; reject `0` and negatives in factorization APIs.
2. Accept negatives by factoring magnitude and returning sign separately; still reject `0`.
3. Accept `0` using a special sentinel factor form.

### Constraints
- Must preserve exact symbolic semantics with no evaluator/tolerance dependency (`docs/EXACTNESS.md`).
- Must provide explicit rejection conditions for invalid factorization-domain inputs (`docs/PHASE_2_PLAN.md`).
- Must be deterministic and canonical across environments (`docs/DETERMINISM.md`).

### Current Status
Open

### Temporary Policy
Hard-fail on `0` and negative inputs at public factorization entry points unless an API explicitly models sign as a separate field.

### Impacts
- `src/basis/factor.ts`
- `src/basis/primes.ts`
- `src/ji/classify.ts`
- `src/ji/generate.ts`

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

### Constraints
- Canonicalization and ordering must be deterministic (`docs/DETERMINISM.md`).
- Basis semantics must be explicit invariants, not implicit convention (`docs/PHASE_2_PLAN.md`).
- Exact-side APIs must avoid approximation-side dependencies (`docs/ARCHITECTURE.md`).

### Current Status
Open

### Temporary Policy
Require ascending unique prime basis order for all new public APIs; reject any non-ascending or duplicate basis definitions.

### Impacts
- `src/basis/basis.ts`
- `src/basis/primes.ts`
- `src/convert/exact/rational.ts`
- `src/ji/types.ts`

## D2-03 — Basis-Bounded Conversion Semantics

### Question
When converting rational intervals to monzos under a declared basis, should unsupported primes be rejected, or represented through automatic basis expansion/padding?

### Why this matters
- This changes public conversion semantics.
- Silent expansion can hide non-canonical behavior and break determinism expectations.
- Phase 4 exact conversion behavior depends on this contract.

### Options
1. Strict bounded mode: reject if any required prime is outside basis.
2. Auto-extend basis deterministically and proceed.
3. Provide two explicit modes, defaulting to strict bounded mode.

### Constraints
- No silent approximation or implicit fallback (`docs/EXACTNESS.md`).
- Unsupported basis vectors must be rejected deterministically per Phase 2 validation (`docs/PHASE_2_PLAN.md`).
- Exact conversion modules must remain evaluator-free (`docs/ARCHITECTURE.md`).

### Current Status
Open

### Temporary Policy
Use strict reject behavior only; any expansion behavior must be an explicit opt-in API mode with distinct typing.

### Impacts
- `src/basis/basis.ts`
- `src/convert/exact/rational.ts`
- `src/ji/classify.ts`

## D2-04 — Monzo Representation Shape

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

### Constraints
- Stable hashing must be structural and platform-invariant (`docs/DETERMINISM.md`).
- Exact representation must stay symbolic/algebraic (`docs/EXACTNESS.md`).
- Public API should remain centralized via stable exports (`docs/ARCHITECTURE.md`).

### Current Status
Open

### Temporary Policy
Treat dense basis-indexed vectors as canonical for exact operations; allow alternate shapes only through explicit conversion helpers.

### Impacts
- `src/ji/types.ts`
- `src/core/hash.ts`
- `src/convert/exact/rational.ts`

## D2-05 — Prime Subgroup Membership Semantics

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

### Constraints
- Subgroup semantics must derive from the same exact prime-structure model as factorization/conversion (`docs/PHASE_2_PLAN.md`).
- No evaluator/tolerance-driven shortcuts in exact classification (`docs/EXACTNESS.md`).
- Classification outcomes must be deterministic for identical inputs (`docs/DETERMINISM.md`).

### Current Status
Open

### Temporary Policy
Implement only strict subgroup membership checks; defer weaker compatibility predicates until explicitly designed.

### Impacts
- `src/ji/classify.ts`
- `src/ji/types.ts`
- `src/basis/basis.ts`

## D2-06 — Complexity Metric Semantics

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

### Constraints
- Metrics must remain exact in exact complexity paths (`docs/ARCHITECTURE.md`, `docs/EXACTNESS.md`).
- Classification and metric outcomes must be deterministic (`docs/DETERMINISM.md`).
- Phase 2 scope includes support size and exponent bounds from exact prime structure (`docs/PHASE_2_PLAN.md`).

### Current Status
Open

### Temporary Policy
Expose both aggregate and directional bound metrics only via explicitly named fields; reject ambiguous optionless “bound” requests.

### Impacts
- `src/complexity/exact.ts`
- `src/complexity/types.ts`
- `src/ji/classify.ts`

## D2-07 — Canonical JI Set Ordering and Dedup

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

### Constraints
- Canonicalization must be structural and deterministic, not runtime-order dependent (`docs/DETERMINISM.md`).
- Exact workflows must not rely on evaluator-based ordering unless explicitly approximate (`docs/EXACTNESS.md`).
- Generated outputs must be canonical with stable dedup/order (`docs/PHASE_2_PLAN.md`).

### Current Status
Open

### Temporary Policy
Use structural canonical ordering only for exact generation APIs; disallow evaluator-based ordering in exact set generation.

### Impacts
- `src/ji/generate.ts`
- `src/ji/sets.ts`
- `src/core/intervalSet.ts`

## D2-08 — Generation Bound Inclusivity Contract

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

### Constraints
- Repeated identical inputs must produce identical generated sets (`docs/DETERMINISM.md`).
- Generation constraints must be enforced exactly from structural data (`docs/PHASE_2_PLAN.md`).
- No hidden approximate filtering in exact generation paths (`docs/EXACTNESS.md`).

### Current Status
Open

### Temporary Policy
Use inclusive bounds after canonical reduction for exact generation APIs; reject mixed-mode bound handling unless explicitly declared.

### Impacts
- `src/ji/generate.ts`
- `src/ji/sets.ts`
- `src/ji/types.ts`
