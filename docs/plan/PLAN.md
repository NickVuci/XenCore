# Xenharmonic Core Tuning Library — Master Plan

This document defines the complete, phase-by-phase implementation plan for the xenharmonic core tuning library.  
The library is designed to be **exact, deterministic, symbolic-first**, and reusable across all future xenharmonic applications.

---

## Guiding Principles (Non-Negotiable)

- **Exactness first**: No floating point math in exact domains.
- **Determinism**: Identical inputs must produce identical outputs across platforms.
- **Symbolic before evaluative**: Interval structure is represented symbolically; numerical evaluation is explicit.
- **No silent approximation**: Approximation is always opt-in and explicitly typed.
- **Separation of concerns**:
  - Structure ≠ tuning
  - Interval ≠ scale
  - Exact ≠ approximate
- **Canonicalization everywhere**: Sets, intervals, and expressions must have canonical forms.

---

## Phase 0 — Architecture & Guardrails (COMPLETED)

### Goal

Freeze the architectural rules before any math is implemented.

### Deliverables

- Repo skeleton and folder layout
- Architectural guard tests
- Dependency boundary enforcement
- Foundational documentation:
  - `ARCHITECTURE.md`
  - `EXACTNESS.md`
  - `DETERMINISM.md`

### Exit Criteria

- No core code can violate layer boundaries
- Exact vs approximate domains are enforced structurally
- Public API boundaries are locked

---

## Phase 1 — Exact Rational Substrate & Universal Inputs (COMPLETED)

### Goal

Create the exact mathematical foundation used by _everything else_.

### Deliverables

- BigInt utilities (gcd, lcm, normalization)
- `BigRational` with canonical invariants
- Strict rational parsing (`"3/2"`, `"7"`)
- Universal/approximate container (`ApproxRatio`)
- Parsing for:
  - cents notation (`100.00c`)
  - decimal ratios (`1.5`)
- Conversion option types:
  - precision
  - rounding
  - tolerance
- JI odd-limit classification
- Deterministic canonicalization of rational interval sets

### Exit Criteria

- Exact rationals are fully stable and tested
- Universal inputs never masquerade as exact
- Odd-limit logic is correct and exact
- All parsing is strict and unambiguous

---

## Phase 2 — Prime Basis, Factorization & JI Limits (NEXT)

### Goal

Enable rigorous just-intonation structure: primes, monzos, and JI interval sets.

### Phase 2A — Prime Utilities & Factorization

**Deliverables**

- Prime generation utilities
- BigInt factorization
- Clear zero/negative handling policy

### Phase 2B — Prime Basis & Monzos

**Deliverables**

- Prime basis abstraction
- Rational ↔ monzo conversion
- Basis-bounded validation

### Phase 2C — JI Classification

**Deliverables**

- Prime limit
- Odd limit (already implemented)
- Prime subgroup membership
- Interval complexity metrics (support size, exponent bounds)

### Phase 2D — JI Interval Set Generation

**Deliverables**

- Deterministic generation of JI interval sets by:
  - odd limit
  - prime limit / subgroup
  - numerator/denominator bounds

### Exit Criteria

- Any rational interval can be classified and generated rigorously
- Monzo representation is exact and reversible
- JI sets are deterministic and canonical

---

## Phase 3 — Symbolic Interval Expression Layer

### Goal

Represent intervals symbolically without evaluation.

### Deliverables

- `IntervalExpr` union (minimal):
  - Rational interval
  - ED step
  - Multiplicative composition
  - Powers
- Structural equality and hashing
- Period/modulo abstraction

### Exit Criteria

- Generators and periods are representable symbolically
- No evaluation is required to manipulate interval structure

---

## Phase 4 — Interval Conversion & Evaluation

### Goal

Convert symbolic intervals into representations explicitly and safely.

### Phase 4A — Exact Conversions

- Rational ↔ monzo
- ED step symbolic handling

### Phase 4B — Universal Evaluation

- Cents output
- Decimal ratio output
- Precision + rounding enforced

### Phase 4C — Approximation Tools

- Nearest-ED fitting
- Rational approximation under constraints

### Exit Criteria

- All evaluation is explicit
- Approximation is never silent
- Exact and approximate domains remain separated

---

## Phase 5 — Generators & Scale Construction

### Goal

Build scales from generators and periods in a reusable way.

### Deliverables

- Generator stacking logic
- Period reduction logic
- Scale construction from interval expressions
- Canonical ordering of pitch classes

### Exit Criteria

- Scales are reproducible and deterministic
- Generator-based scales are fully formalized

---

## Phase 6 — Scale Analysis Frameworks (MOS, MV2, MV3, CS)

### Goal

Analyze scale structure independently of tuning system.

### Deliverables

- MOS (MV2) detection
- Step pattern notation (`aL bs`)
- MV3 detection
- Constant-structure checks

### Exit Criteria

- Scale analysis is generic and reusable
- No EDO-specific assumptions are baked in

---

## Phase 7 — Equal Divisions (ED / OD / UD)

### Goal

Implement all three equal-division families correctly and safely.

### Deliverables

- Multiplicative equal divisions (ED)
- Additive equal divisions (OD)
- Additive-reciprocal divisions (UD)
- Integration with scale construction and analysis

### Exit Criteria

- ED/OD/UD are first-class citizens
- All can be analyzed using the same scale tools

---

## Phase 8 — Temperament & Export

### Goal

Support temperament logic without conflating it with tuning targets.

### Deliverables

- Temperament mappings
- Comma handling
- Tuning target application
- Export formats (`.scl`, `.kbm`, `.tun`, etc.)

### Exit Criteria

- Temperaments remain symbolic
- Exports are deterministic and reproducible

---

## Final State

When all phases are complete, the library will:

- Support **pure JI, EDOs, MOS, temperaments, and xenharmonic scales**
- Be **backend-agnostic**, exact, and reusable
- Serve as the single source of truth for all xenharmonic tools

---

## Status Summary

| Phase     | Status      |
| --------- | ----------- |
| Phase 0   | ✅ Complete |
| Phase 1   | ✅ Complete |
| Phase 2   | ⏭ Next     |
| Phase 3–8 | ⏳ Planned  |
