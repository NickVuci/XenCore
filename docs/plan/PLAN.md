> **Historical.** This is the original xen-tune-core math library plan. Its design rules (exactness, determinism, symbolic before evaluated) still apply; its phases and status do not. Current status: [ROADMAP.md](../ROADMAP.md). Overall plan: the platform [master plan](https://github.com/NickVuci/IntroToXen/blob/main/PROJECT_GUIDE.md).

# Xenharmonic Core Tuning Library - Master Plan

This document defines the phase-by-phase implementation plan for the xenharmonic core tuning library.
The plan is authoritative and constrained by exactness, determinism, and symbolic-first architecture.

---

## Guiding Principles (Non-Negotiable)

- Exactness first: no floating-point math in exact domains.
- Determinism: identical inputs must produce identical outputs across platforms.
- Symbolic before evaluated: interval structure is represented symbolically; numeric evaluation is explicit.
- No silent approximation: approximation is always opt-in and explicitly typed.
- Separation of concerns:
  - Structure != tuning
  - Interval != scale
  - Exact != approximate
- Canonicalization: sets, intervals, and expressions must have canonical forms.

---

## Phase 0 - Architecture and Guardrails (COMPLETED)

### Goal

Freeze architectural rules before mathematical implementation.

### Deliverables

- Repository skeleton and folder layout
- Architectural guard tests
- Dependency boundary enforcement
- Foundational documents:
  - `ARCHITECTURE.md`
  - `EXACTNESS.md`
  - `DETERMINISM.md`

### Exit Criteria

- Core code cannot violate layer boundaries.
- Exact and approximate domains are structurally separated.
- Public API boundary is locked.

---

## Phase 1 - Exact Rational Substrate and Universal Inputs (COMPLETED)

### Goal

Establish the exact mathematical substrate and explicit universal input handling.

### Deliverables

- BigInt utilities (gcd, lcm, normalization)
- `BigRational` with canonical invariants
- Strict rational parsing (`"3/2"`, `"7"`)
- Universal evaluated container (`ApproxRatio`)
- Parsing for:
  - cents notation (`100.00c`)
  - decimal ratio (`1.5`)
- Conversion option types:
  - precision
  - rounding
  - tolerance
- JI odd-limit classification
- Deterministic canonicalization of rational interval sets

### Exit Criteria

- Exact rational behavior is stable and tested.
- Universal evaluated inputs never masquerade as exact.
- Odd-limit logic is correct and exact.
- Parsing is strict and unambiguous.

---

## Phase 2 - Prime Basis, Factorization, and JI Limits (NEXT)

### Goal

Enable rigorous just-intonation structure through primes, monzos, and JI interval sets.

### Deliverables

#### Phase 2A - Prime Utilities and Factorization

- Prime generation utilities
- BigInt factorization
- Clear zero and negative handling policy

#### Phase 2B - Prime Basis and Monzos

- Prime basis abstraction
- Rational <-> monzo conversion
- Basis-bounded validation

#### Phase 2C - JI Classification

- Prime limit
- Odd limit (already implemented)
- Prime subgroup membership
- Interval complexity metrics (support size, exponent bounds)

#### Phase 2D - JI Interval Set Generation

- Deterministic generation of JI interval sets by:
  - odd limit
  - prime limit and subgroup
  - numerator and denominator bounds

### Exit Criteria

- Rational intervals can be classified and generated rigorously.
- Monzo representation is exact and reversible.
- JI interval sets are deterministic and canonical.

---

## Phase 3 - Symbolic Interval Expression Layer

Detailed plan: `docs/PHASE_3_PLAN.md`.

### Goal

Represent intervals symbolically without evaluation.

### Deliverables

- `IntervalExpr` union (minimal):
  - rational interval
  - ED step
  - multiplicative composition
  - powers
- Structural equality and hashing
- Period and modulo abstraction

### Exit Criteria

- Generators and periods are representable symbolically.
- Interval structure can be manipulated without evaluation.

---

## Phase 4 - Interval Conversion and Evaluation

### Goal

Convert symbolic intervals into exact or approximate representations explicitly and safely.

### Deliverables

#### Phase 4A - Exact Conversions

- Rational <-> monzo
- ED-step symbolic handling

#### Phase 4B - Universal Evaluation

- Cents output
- Decimal-ratio output
- Precision and rounding enforcement

#### Phase 4C - Approximation Tools

- Nearest-ED fitting
- Rational approximation under constraints

#### Phase 4D - Notation Bridge

- Explicit notation conversion between fraction, decimal ratio, and cents
- Typed approximation semantics for cross-notation paths
- Explicit rational-fit constraints for approximate-to-fraction conversion

### Exit Criteria

- Evaluation is explicit.
- Approximation is never silent.
- Exact and approximate domains remain separated.

---

## Phase 5 - Generators and Scale Construction

### Goal

Build scales from generators and periods in a reusable way.

### Deliverables

- Generator stacking logic
- Period reduction logic
- Scale construction from interval expressions
- Canonical ordering of pitch classes

### Exit Criteria

- Scale construction is reproducible and deterministic.
- Generator-based scales are formalized.

---

## Phase 6 - Scale Analysis Frameworks (MOS, MV2, MV3, CS)

### Goal

Analyze scale structure independently of tuning system.

### Deliverables

- MOS (MV2) detection
- Step-pattern notation (`aL bs`)
- MV3 detection
- Constant-structure checks

### Exit Criteria

- Scale analysis is generic and reusable.
- No EDO-specific assumptions are embedded.

---

## Phase 7 - Equal Divisions (ED / OD / UD)

### Goal

Implement all three equal-division families correctly and safely.

### Deliverables

- Multiplicative equal divisions (ED)
- Additive equal divisions (OD)
- Additive-reciprocal divisions (UD)
- Integration with scale construction and analysis

### Exit Criteria

- ED, OD, and UD are first-class domains.
- All three can be analyzed with the same scale tools.

---

## Phase 8 - Temperament and Export

### Goal

Support temperament logic without conflating it with tuning targets.

### Deliverables

- Temperament mappings
- Comma handling
- Tuning target application
- Export formats (`.scl`, `.kbm`, `.tun`, etc.)

### Exit Criteria

- Temperament representations remain symbolic.
- Exports are deterministic and reproducible.

---

## Final State

At completion, the library provides a unified, deterministic core for JI, equal divisions, generator-derived scales, analysis, temperament, and export.

---

## Status Summary

| Phase | Status |
| --- | --- |
| Phase 0 | Complete |
| Phase 1 | Complete |
| Phase 2 | Next |
| Phase 3-8 | Planned |
