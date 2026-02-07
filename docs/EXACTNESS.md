# Exactness

## Exact vs Approximate Operations

- Exact: rational and integer-domain representations.
- Approximate: evaluator-based and fit-based approximations.

## Conversion Regimes

- Exact conversions live in src/convert/exact.
- Universal evaluated conversions live in src/convert/universal and may rely on eval.
- Cross-family approximations live in src/convert/approx.

## ApproxRatio Concept

ApproxRatio is a placeholder for an approximation result with declared error bounds.

## Evaluator Quarantine

All evaluator-based logic is isolated to src/eval and optional conversion layers.
