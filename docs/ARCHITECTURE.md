# Architecture

## 1) Title and Purpose

xen-tune-core is a reusable core tuning/interval backend for xenharmonic applications.
The architecture must prioritize exactness, determinism, and reusable domain layers.

## 2) Repository Layout Overview

Top-level layout summary:

```text
.
+- src/
+- docs/
+- test/ (not present as a directory in this repository)
```

Observed test location:

- The repository currently stores test files at the root (`architecture.test.ts`, `publicApi.test.ts`) rather than in a `test/` folder.

Major `src/` subfolders:

- `src/core/`: exact core contracts for errors, hashing, equality, interval sets, and core types.
- `src/util/`: shared utility contracts (assertions, memoization, utility types) used across layers.
- `src/eval/`: evaluator contracts and evaluator-related types for approximation-capable workflows.
- `src/convert/`: conversion contracts split into `exact/`, `universal/`, and `approx/` regimes.
- `src/notations/`: notation parsing/formatting contracts (ratio, monzo, ED, cents, decimal ratio).
- `src/basis/`: prime basis and factorization domain contracts.
- `src/ji/`: just-intonation domain contracts (types, classification, generation, sets).
- `src/period/`: period-domain contracts for modular reduction and ordering.
- `src/generators/`: generator stacking, iteration, and generator-derived scale contracts.
- `src/complexity/`: complexity metric contracts and exact/approx complexity split.
- `src/scales/`: scale-domain contracts for building, patterns, analysis, comparison, and scale complexity.
- `src/equaldiv/`: equal-division domain contracts (multiplicative/additive/additive-reciprocal/common).
- `src/temperament/`: temperament mapping and comma-domain contracts.
- `src/export/`: external format export contracts (`scl`, `kbm`, `tun`, `mts`).

## 3) Layering Model (The Onion)

### Layer A: Core Exact Truth (`src/core`, `src/util`)

Responsibilities:

- Define exact, deterministic foundational contracts and invariants.
- Define canonical equality/hash/set semantics for exact domains.
- Provide general-purpose utility contracts that do not encode approximation.

Forbidden responsibilities:

- Must not implement evaluator-based approximation behavior.
- Must not encode notation-level parsing/formatting policy.
- Must not depend on analysis, temperament, or export concerns.

Allowed dependencies:

- `src/core` may import only `src/core` and `src/util`.
- `src/util` may import only `src/util`.

Forbidden dependencies:

- `src/core` and `src/util` must not import `src/eval`.
- `src/core` and `src/util` must not import `src/convert/universal` or `src/convert/approx`.
- `src/core` and `src/util` must not import `src/notations`, `src/scales`, `src/temperament`, `src/export`, or higher domain layers.

### Layer B: Approximation Quarantine (`src/eval`)

Responsibilities:

- Define evaluator interfaces/types for explicit approximation workflows.
- Isolate tolerance/error-model concepts from exact layers.

Forbidden responsibilities:

- Must not redefine exact core semantics.
- Must not become a general domain utility bucket.

Allowed dependencies:

- May import from `src/core` and `src/util`.
- May depend on internal `src/eval` modules.

Forbidden dependencies:

- Must not import from `src/convert/approx`, `src/convert/universal`, or other feature layers in ways that invert dependency direction.

### Layer C: Conversion Boundary (`src/convert`)

#### C1: Exact Conversions (`src/convert/exact`)

Responsibilities:

- Define exact conversion contracts (for example rational and exact ED-step conversions).
- Preserve exactness and determinism with no evaluator requirement.

Forbidden responsibilities:

- Must not use evaluator/tolerance-driven approximation.

Allowed dependencies:

- May import from `src/core`, `src/util`, and `src/convert/types`.

Forbidden dependencies:

- Must not import `src/eval`.

#### C2: Universal Conversions (`src/convert/universal`)

Responsibilities:

- Define conversion contracts that may require evaluator context for cross-representation conversion.

Forbidden responsibilities:

- Must not silently claim exactness when evaluator/tolerance is required.

Allowed dependencies:

- May import from `src/core`, `src/util`, `src/eval`, and `src/convert/types`.

Forbidden dependencies:

- Must not back-propagate evaluator requirements into `src/core`.

#### C3: Approximate Conversions (`src/convert/approx`)

Responsibilities:

- Define fit/comparison contracts explicitly based on approximation.

Forbidden responsibilities:

- Must not present approximate results as exact equivalents.

Allowed dependencies:

- May import from `src/core`, `src/util`, `src/eval`, and `src/convert/types`.

Forbidden dependencies:

- Must not force exact-only layers to import approximation modules.

Architectural boundary:

- `src/convert/exact` and `src/core` form the exact side.
- `src/eval`, `src/convert/universal`, and `src/convert/approx` form the approximation-capable side.
- Exact-side modules must not import approximation-side modules.

### Layer D: Domain Construction (`src/basis`, `src/ji`, `src/period`, `src/generators`, `src/equaldiv`)

Responsibilities:

- Define reusable domain construction contracts over exact primitives.
- Provide composition points for building scales/temperaments.

Forbidden responsibilities:

- Must not bypass exact contracts through hidden approximation.
- Must not embed export-format serialization logic.

Allowed dependencies:

- May import from `src/core`, `src/util`, and exact conversion contracts.
- May use evaluator-based conversions only when APIs explicitly require evaluator/tolerance.

Forbidden dependencies:

- Must not implicitly depend on approximation layers for exact APIs.

### Layer E: Notations (`src/notations`)

Responsibilities:

- Define representation parsing/formatting contracts for supported notation families.

Forbidden responsibilities:

- Must not redefine domain truth semantics already owned by `src/core`.
- Must not introduce hidden lossy conversion in exact notation APIs.

Allowed dependencies:

- May import from `src/core`, `src/util`, and conversion modules as needed by explicit API contracts.

Forbidden dependencies:

- Must not force `src/core` to depend on notations.

### Layer F: Analysis (`src/scales`)

Responsibilities:

- Define scale construction, pattern handling, comparison, and analysis contracts.
- Own analysis subdomains such as `scales/analyze` and scale-specific complexity (`scales/complexity`).

Forbidden responsibilities:

- Must not mutate or weaken core equality/hash invariants.
- Must not hide evaluator/tolerance requirements in APIs.

Allowed dependencies:

- May import construction/domain layers, `src/core`, `src/util`, and conversion modules.
- May use evaluator-based conversions only when function contracts explicitly include evaluator/tolerance inputs.

Forbidden dependencies:

- Must not introduce implicit approximation in APIs that are declared exact.

### Layer G: Complexity (`src/complexity`, `src/scales/complexity`)

Responsibilities:

- Define metric contracts for complexity with explicit exact vs approximate split.
- Keep scale-level metrics aligned with general complexity semantics.

Forbidden responsibilities:

- Must not blur exact and approximate metric semantics.

Allowed dependencies:

- May import from `src/core`, `src/util`, and relevant domain modules.
- Approximate complexity modules may import approximation-capable conversion/evaluator modules when explicit.

Forbidden dependencies:

- Exact complexity modules must not import evaluator-based approximation modules.

### Layer H: Temperament (`src/temperament`)

Responsibilities:

- Define temperament mapping and comma-domain contracts.

Forbidden responsibilities:

- Must not own generic conversion, notation, or export infrastructure.

Allowed dependencies:

- May import from exact core/domain layers and explicit conversion interfaces.

Forbidden dependencies:

- Must not require downstream modules to violate exact-vs-approx boundaries.

### Layer I: Export/Interop (`src/export`)

Responsibilities:

- Define outbound serialization/export contracts for supported external formats.

Forbidden responsibilities:

- Must not become the source of domain truth.
- Must not add hidden non-deterministic formatting behavior.

Allowed dependencies:

- May import from upstream domain layers (`core`, `scales`, `temperament`, etc.) and utilities.

Forbidden dependencies:

- Upstream core/domain layers must not depend on `src/export`.

## 4) Dependency Rules (Concrete)

Rules matrix:

- `src/core` may import: `src/core`, `src/util`.
- `src/core` must not import: `src/eval`, `src/notations`, `src/convert/universal`, `src/convert/approx`, `src/scales`, `src/temperament`, `src/export`, and other higher-level domains.
- `src/util` may import: `src/util`.
- `src/util` must not import: feature/domain folders.
- `src/convert/exact` may import: `src/core`, `src/util`, `src/convert/types`.
- `src/convert/exact` must not import: `src/eval`.
- `src/convert/universal` may import: `src/eval` (and `src/core`, `src/util`, `src/convert/types`).
- `src/convert/universal` must not import: modules only to reverse dependency direction into `core`.
- `src/convert/approx` may import: `src/eval` (and `src/core`, `src/util`, `src/convert/types`).
- `src/convert/approx` must not import: modules only to force approximate concerns into exact APIs.
- Analysis code (`src/scales/**`) may use evaluator-based conversions only when the API explicitly requires evaluator/tolerance.

Current enforcement in tests:

- `architecture.test.ts` enforces that `src/core` does not import `eval`, `convert/universal`, `convert/approx`, or `notations`.
- `architecture.test.ts` enforces that `src/convert/exact` does not import `eval`.
- Additional rules in this document are normative architecture policy and may require additional guard tests as implementation expands.

## 5) Public API Boundary

- `src/index.ts` is the whole public surface of `src/`. Consumers get it as `xencore`, or as the published browser library.
- Internal module paths are unstable and not supported as public API.
- `package.json` maps each entry point (`.`, `./music`, `./rhythm`, `./transport`, `./project`, `./samples/*`) to committed files, so the package installs from Git with nothing to build.
- `publicApi.test.ts` packs XenCore, installs it in an empty folder and checks that those entry points load, share one copy of the mathematics, and expose nothing else.

## 6) Module Responsibilities (Folder-by-folder)

### `src/core/`

- Belongs: exact base contracts for types, errors, hashing, equality, interval-set semantics.
- Must not include: evaluator/tolerance logic, notation parsing policy, analysis/export logic.
- Typical functionality: canonicalization contracts, structural equality rules, stable hash contracts.

### `src/util/`

- Belongs: generic support contracts such as assertions, memoization, reusable helper types.
- Must not include: domain-specific musical logic or approximation policy.
- Typical functionality: assertion contracts, memo behavior contracts, shared utility type shapes.

### `src/eval/`

- Belongs: evaluator interface/types that make approximation explicit.
- Must not include: exact-domain truth definitions that belong to `core`.
- Typical functionality: evaluator capability contracts, tolerance-aware evaluation typing.

### `src/convert/`

- Belongs: conversion contracts and shared conversion types.
- Must not include: unrelated analysis/export responsibilities.
- Typical functionality: exact conversion (`exact/`), evaluator-capable universal conversion (`universal/`), approximation fit/comparison (`approx/`).

### `src/notations/`

- Belongs: parse/format and notation-specific contracts for ratio/monzo/ED/cents/decimal ratio.
- Must not include: hidden approximation in exact notation APIs or core invariant ownership.
- Typical functionality: notation tokenization/parsing contracts, normalized formatting contracts.

### `src/basis/`

- Belongs: basis, prime, and factoring contracts.
- Must not include: evaluator policy or external export formatting.
- Typical functionality: basis specification contracts, prime-set/factorization domain contracts.

### `src/ji/`

- Belongs: just-intonation-specific types, classification, generation, and set contracts.
- Must not include: notation/export concerns not required by JI contracts.
- Typical functionality: JI type shapes, JI set/generation/classification contracts.

### `src/period/`

- Belongs: periodic reduction and ordering contracts.
- Must not include: approximation fitting and exporter concerns.
- Typical functionality: modulo-period behavior contracts, deterministic period ordering contracts.

### `src/generators/`

- Belongs: generator stacking, iteration, and generator-based scale construction contracts.
- Must not include: format-export serialization.
- Typical functionality: generator traversal/stacking contracts, generator-derived scale contract inputs.

### `src/complexity/`

- Belongs: complexity metric type contracts and exact/approx complexity splits.
- Must not include: ambiguous APIs that hide exact-vs-approx mode.
- Typical functionality: metric family contracts, exact metric vs approximate metric contracts.

### `src/scales/`

- Belongs: scale types, building, pattern processing, equivalence comparison, analysis modules, scale-specific complexity.
- Must not include: hidden evaluator requirements in APIs presented as exact.
- Typical functionality: build-from-generator/interval contracts, pattern canonicalization/parse contracts, analysis metric contracts.

### `src/equaldiv/`

- Belongs: equal-division domain contracts (multiplicative/additive/additive-reciprocal/common).
- Must not include: exporter-specific formatting or unrelated temperament ownership.
- Typical functionality: equal-division arithmetic model contracts and shared ED domain contracts.

### `src/temperament/`

- Belongs: temperament mapping and comma handling contracts.
- Must not include: general notation parsing or export format ownership.
- Typical functionality: temperament-map contract definitions, comma relationship contracts.

### `src/export/`

- Belongs: outbound interop contracts for `scl`, `kbm`, `tun`, and `mts`.
- Must not include: canonical core identity/equality ownership.
- Typical functionality: deterministic export payload/serialization contracts for external consumers.

## 7) Phase Philosophy (Phase 0 and beyond)

Phase 0:

- Must prioritize scaffolding, invariants, contracts, guardrails, and architecture documentation.
- Must keep mathematical implementation minimal or absent while boundaries are established.

Later phases:

- May add concrete algorithms and full domain implementations behind these contracts.
- Must preserve exactness/determinism boundaries and public API stability rules.

Additive evolution:

- New frameworks/features should be added as new modules in the appropriate layer.
- New modules must not break core contracts or collapse exact-vs-approx boundaries.

Uncertainty note:

- Current source files are primarily interface stubs with TODO markers; this architecture defines required boundaries, while implementation specifics remain intentionally deferred.

## 8) Contribution Rules (Short, practical)

- Approximation must not appear in exact layers (`src/core`, exact paths, exact API contracts).
- Precision, rounding, and tolerance behavior must not rely on silent defaults.
- APIs should favor explicit option structs over implicit parameter coupling.
- Ordering, canonicalization, and hashing semantics must remain deterministic.
- New cross-layer dependencies must be accompanied by guard tests (or guard-test updates) that enforce the intended boundary.
