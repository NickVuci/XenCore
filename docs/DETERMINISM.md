# Determinism

## 1) Purpose

`xen-tune-core` is a shared tuning and interval core intended to be consumed by multiple applications through a single public API surface. Determinism is critical because cross-application reuse is only reliable when identical inputs always yield identical outputs, independent of host environment details.

This repository is currently a Phase 0 scaffold with contract stubs and architectural guardrails. Therefore, determinism requirements in this document are normative contracts that contributors must preserve as implementation work is added.

## 2) Determinism Guarantees

The library must guarantee that identical logical inputs produce identical logical outputs.

This guarantee must hold across:
- different machines
- different runtimes
- different evaluation orders

Determinism is an architectural requirement of the library and must not be treated as an incidental property of a specific implementation.

## 3) Stable Hashing

In this library, stable hashing means hash results are derived from canonical structure and remain invariant for equivalent values across runs and platforms.

Hashing must be structural, not identity-based:
- Hashes must be computed from value structure and symbols.
- Hashes must not depend on object identity, memory address, allocation timing, or process-local identity.

Stable hashes are required for:
- deterministic deduplication
- deterministic caching behavior
- deterministic canonical set behavior

The repository does not currently define a concrete hash algorithm in `src/core/hash.ts`; contributors may choose an algorithm, but it must satisfy the stability requirements above.

## 4) Equality Semantics

The library must preserve two distinct equality modes.

Exact equality:
- must represent structural or symbolic equivalence
- must not perform numeric evaluation
- must not rely on floating-point comparisons

Approximate equality:
- must be evaluator-based
- must be tolerance-dependent
- must be treated as a separate semantic mode

Approximate equality must always be explicit and opt-in. Exact operations must not silently degrade into approximate behavior.

## 5) Ordering Policies

Ordering intervals and scales is non-trivial because multiple representations may describe related musical meaning while preserving different structure.

The library must distinguish:
- exact ordering (structure-based)
- evaluator-based ordering (numeric and tolerance-aware)

When comparisons are equal under the active ordering mode, deterministic tie-breaking must be applied so outputs are reproducible.

Iteration order must never change semantic results. Implementations must not depend on incidental traversal behavior.

The repository currently defines ordering contracts as stubs (for example `src/period/ordering.ts`) and does not yet define concrete tie-break sequences; this remains an explicit implementation obligation.

## 6) Canonicalization

Canonical forms must be defined for:
- interval sets
- JI interval sets
- scales

For each canonical form, implementations must provide:
- stable deduplication
- stable ordering
- stable serialization

Canonicalization is required for reproducibility, because reproducibility requires semantically equivalent inputs to normalize to one stable representation before hashing, equality checks, or persistence.

The repository currently exposes contract points for these domains (for example `src/core/intervalSet.ts`, `src/ji/sets.ts`, and `src/scales/pattern/canonicalize.ts`) but does not yet define concrete canonicalization procedures.

## 7) Prohibited Sources of Nondeterminism

The following practices are prohibited:
- floating-point math in exact layers
- implicit numeric evaluation inside exact semantics
- implicit rounding or implicit tolerance
- reliance on object insertion order as semantic truth
- reliance on runtime-specific iteration behavior
- reliance on process-specific identity (addresses, references, allocation order)

If deterministic behavior requires approximation, approximation must be explicit, isolated, and contract-defined.

## 8) Enforcement Mechanisms

Determinism must be enforced by architecture and contracts, not by developer discipline alone.

Current repository guardrails include:
- dependency boundaries documented in `docs/ARCHITECTURE.md`
- architecture import guard tests in `architecture.test.ts` (including evaluator quarantine constraints)
- public API boundary tests in `publicApi.test.ts`

Uncertainty note: this Phase 0 repository does not yet contain dedicated determinism guard tests for hash stability, canonical ordering, or serialization stability. Those checks are required future enforcement work under these rules.
