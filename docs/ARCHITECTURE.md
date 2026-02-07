# Architecture

## Layer Diagram (Textual)

- Public API: src/index.ts
- Core data contracts: src/core
- Utility helpers: src/util
- Evaluation quarantine: src/eval
- Conversions: src/convert (exact, universal, approx)
- Domain modules: notations, basis, ji, period, generators, complexity, scales, equaldiv, temperament, export

## Dependency Rules

- src/core never imports eval, convert/universal, convert/approx, or notations.
- convert/exact never imports eval.
- convert/universal and convert/approx may import eval.
- All consumers import from src/index.ts only.

## Public API Rule

The only supported import surface is src/index.ts, enforced by package exports and tests.

## Guardrail Philosophy

Phase 0 prioritizes boundaries and contracts. Logic is deferred to later phases.
