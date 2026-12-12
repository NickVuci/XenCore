> **Historical.** This is the original xen-tune-core math library plan. Its design rules (exactness, determinism, symbolic before evaluated) still apply; its phases and status do not. Current status: [ROADMAP.md](ROADMAP.md). Overall plan: the platform [master plan](https://github.com/NickVuci/IntroToXen/blob/main/PROJECT_GUIDE.md).

# Phase 3 — Symbolic Interval Expression Layer

## Phase Goal
- Phase 3 formalizes symbolic interval expressions so interval structure can be composed, compared, and grouped without implicit numeric evaluation.

## Scope Boundaries
- Includes a minimal symbolic `IntervalExpr` AST with rational, ED-step, multiply, and power nodes.
- Includes explicit constructor invariants for symbolic expression validity.
- Includes deterministic shallow canonicalization rules for symbolic structure.
- Includes structural equality and structural hashing derived from canonical expression shape.
- Includes symbolic period/modulo abstractions with explicit shift semantics.
- Includes minimal generator/scale symbolic type surfaces required by downstream phases.
- Does not include evaluator-driven conversion or approximation behavior.
- Does not include algebraic simplification that collapses symbolic structure into evaluated values.
- Does not include Phase 5 generator/scale algorithms.

## Decision Defaults
- Canonicalization depth is shallow only:
  - Flatten multiply nodes.
  - Sort multiply factors by canonical structural key.
  - Fold nested powers by multiplying exponents.
  - Collapse single-factor multiply nodes.
- Algebraic value simplification is explicitly out of scope:
  - No cancellation.
  - No rational folding across multiplication/power trees.
  - No numeric evaluation.
- Division is represented only via negative exponents (`pow` with negative exponent).
- No dedicated `Div` node is introduced in Phase 3.
- This document is the single decision authority for Phase 3 (no separate `PHASE_3_DECISIONS.md`).

## Conceptual Foundations
- Symbolic exactness:
  - Exactness is preserved by structure and explicit contracts, not evaluator output.
- Structural identity:
  - Two symbolic intervals are equal when their canonical structural forms match.
- Stable determinism:
  - Canonicalization, equality, and hash output must be stable across runs/platforms for identical inputs.
- Explicit periodicity:
  - Period shifts are symbolic transformations with explicit shift count, not implicit reduction.

## Public API Targets

### `src/core/types.ts`
- `IntervalExpr` union with:
  - `RationalIntervalExpr`
  - `EdStepIntervalExpr`
  - `MulIntervalExpr`
  - `PowIntervalExpr`
- Constructors and guard:
  - `makeRationalExpr`
  - `makeEdStepExpr`
  - `makeMulExpr`
  - `makePowExpr`
  - `isIntervalExpr`
- Required invariants:
  - Rational values must be strictly positive.
  - ED-step divisions must be `>= 1`.
  - ED-step period must be strictly positive and not `1/1`.
  - Multiply expressions must have at least one factor.
  - Power expressions must have non-zero exponent.

### `src/core/equality.ts`
- `canonicalizeIntervalExpr(expr): IntervalExpr`
- `intervalExprStructuralKey(expr): string`
- `equalIntervalExpr(a, b): boolean`
- `compareIntervalExprStructural(a, b): -1 | 0 | 1`
- Canonicalization rules are exactly the shallow rules defined above.

### `src/core/hash.ts`
- `stableHashIntervalExpr(expr): string`
- Hash input must be canonical structural key.

### `src/period/mod.ts`
- `SymbolicPeriodClass` with:
  - `period`
  - `representative`
  - `shift`
- `applyPeriodShift(expr, period, shift): IntervalExpr`
- Shift semantics are explicit and symbolic.

### `src/period/ordering.ts`
- `compareSymbolicPeriodClass(a, b): -1 | 0 | 1`
- Deterministic tie-break order:
1. Period structural key
2. Representative structural key
3. Shift numeric value

### `src/generators/*` and `src/scales/types.ts`
- Replace placeholder-only types with minimal symbolic interfaces consuming `IntervalExpr` and `SymbolicPeriodClass`.
- Keep algorithmic behavior deferred to Phase 5.

## Subphases

### Subphase 3A — Symbolic Data Model
#### Objective
- Introduce the minimal symbolic AST and constructor/guard invariants.
#### Deliverables
- `IntervalExpr` union and constructors in `src/core/types.ts`.
#### Completion Criteria
- Invalid AST shapes are rejected explicitly at constructor boundaries.

### Subphase 3B — Canonicalization, Equality, and Hashing
#### Objective
- Make symbolic identity deterministic via canonical structure.
#### Deliverables
- Canonicalization/equality functions in `src/core/equality.ts`.
- Structural hash function in `src/core/hash.ts`.
#### Completion Criteria
- Structurally equivalent expressions compare equal and hash identically.

### Subphase 3C — Symbolic Period/Modulo Abstractions
#### Objective
- Introduce explicit symbolic period shifting and ordering.
#### Deliverables
- `SymbolicPeriodClass` and period shift API in `src/period/mod.ts`.
- Deterministic ordering API in `src/period/ordering.ts`.
#### Completion Criteria
- Period class ordering is deterministic and stable under repeated runs.

### Subphase 3D — Symbolic Generator/Scale Type Surfaces
#### Objective
- Prepare downstream scale work with Phase-3-compatible symbolic interfaces.
#### Deliverables
- Minimal symbolic interfaces in:
  - `src/generators/stack.ts`
  - `src/generators/iterate.ts`
  - `src/generators/scale.ts`
  - `src/scales/types.ts`
#### Completion Criteria
- Public type surfaces can represent symbolic generator/period-aware scale data without evaluator dependencies.

## Validation And Invariants
- Invariants:
  - Constructor-level rejections for malformed symbolic contracts.
  - Canonicalization preserves symbolic form and does not evaluate.
- Determinism:
  - Canonical keys and hashes are stable for equivalent structures.
  - Ordering behavior for symbolic period classes is deterministic.
- Rejections:
  - Invalid ED period/division contracts are rejected.
  - Empty multiply and zero exponent powers are rejected.

## Test Plan
- `test/intervalExpr.phase3a.test.ts`
  - Construction success/rejection coverage for each AST node.
- `test/intervalExpr.canonicalize.phase3b.test.ts`
  - Multiply commutativity via canonicalization, flattening, power folding, single-factor collapse, no aggressive simplification.
- `test/intervalExpr.equality-hash.phase3b.test.ts`
  - Equality/hash/key behavior for equivalent and non-equivalent structures.
- `test/period.mod.phase3c.test.ts`
  - Explicit shift behavior and period-class canonical stability.
- `test/period.ordering.phase3c.test.ts`
  - Deterministic tie-break ordering contract.
- Existing guardrails remain required:
  - `architecture.test.ts`
  - `publicApi.test.ts`
  - `npm run typecheck`
  - `npm test`
  - `npm run lint`

## Interactions With Phase 4 and Phase 5
- Phase 4 depends on Phase 3 symbolic AST and structural semantics as exact conversion inputs.
- Phase 5 depends on Phase 3 symbolic period and generator/scale type surfaces.
- Phase 3 must not leak evaluator concerns into exact symbolic layers.

## Risks And Constraints
- Risk: accidental algebraic simplification can collapse symbolic intent.
  - Constraint: canonicalization remains shallow only.
- Risk: nondeterministic factor ordering in multiplication trees.
  - Constraint: sort factors by canonical structural key.
- Risk: introducing implicit division/evaluation semantics.
  - Constraint: division is represented only as negative powers; no implicit evaluation.
- Risk: instability in symbolic ordering for period classes.
  - Constraint: enforce fixed tie-break order (period key, representative key, shift).

## Exit Criteria
- `IntervalExpr` supports rational, ED-step, multiply, and power with enforced invariants.
- Canonicalization is deterministic and shallow as defined.
- Structural equality and hashing are stable and platform-independent.
- Period/mod abstractions operate symbolically with explicit shifts only.
- Generators and periods are representable symbolically for downstream phases.
- Quality gates pass: `typecheck`, `test`, and `lint`.
