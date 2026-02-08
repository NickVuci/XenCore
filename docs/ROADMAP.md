# Project Roadmap

## Overview
xen-tune-core is a core tuning and interval library for xenharmonic music, including systems that extend beyond conventional 12-tone practice. Its role is to provide a consistent foundation for representing intervals, constructing scales, and analyzing tuning structures across multiple xenharmonic approaches.

The project emphasizes exactness, determinism, and symbolic representation. Exact and approximate work are kept distinct by design, and outputs are intended to be stable and reproducible for the same inputs.

## Design Philosophy
- Exact and approximate representations are treated as separate domains.
- Symbolic structure is preserved before numeric evaluation.
- Deterministic behavior is required so identical inputs yield identical outputs.
- Components are modular so new tuning families and analyses can be added without changing core principles.

## Roadmap by Phase

### Phase 0 — Architecture and Guardrails
This phase establishes the project’s structural rules before expanding mathematical capabilities. It defines boundaries between major concepts so future work remains consistent and maintainable. The intent is to protect exactness and deterministic behavior at the architecture level from the beginning.

This unlocks a stable foundation for all later phases.

### Phase 1 — Exact Rational Substrate and Universal Inputs
This phase introduces the exact rational core and a unified way to accept common interval inputs. It focuses on strict, unambiguous interpretation and canonical forms so equivalent inputs map to the same internal meaning. It also separates exact representations from evaluated approximations.

This unlocks reliable interval handling and consistent input behavior for contributors and users.

### Phase 2 — Prime Basis, Factorization, and JI Limits
This phase adds prime-based structure for just-intonation reasoning and interval classification. It expands how intervals can be described, compared, and grouped under explicit musical constraints. The emphasis remains on exact and canonical results.

This unlocks rigorous just-intonation classification and deterministic interval-set generation.

### Phase 3 — Symbolic Interval Expression Layer
This phase formalizes symbolic interval expressions so interval relationships can be manipulated without immediate numeric evaluation. It introduces stable symbolic identity and comparison behavior. This allows interval structures to remain expressive while preserving determinism.

This unlocks reusable symbolic building blocks for conversion, scales, and temperament work.

### Phase 4 — Interval Conversion and Evaluation
This phase defines explicit pathways from symbolic structures to exact or approximate evaluated forms. It keeps approximation intentional rather than automatic. Evaluation settings are treated as explicit inputs to preserve predictable behavior.

This unlocks safe, transparent conversion and evaluation across exact and approximate workflows.

### Phase 5 — Generators and Scale Construction
This phase introduces scale construction from generators, periods, and interval expressions under consistent ordering rules. It focuses on reproducible construction behavior across equivalent inputs. The goal is a dependable framework for producing structured scale forms.

This unlocks deterministic scale-building workflows.

### Phase 6 — Scale Analysis Frameworks (MOS, MV2, MV3, CS)
This phase adds reusable analysis frameworks for describing scale structure. It is designed to be tuning-family agnostic, so analysis logic can be shared across different systems. Outputs are standardized so results remain comparable and stable.

This unlocks consistent structural analysis of scales without tying analysis to a single tuning approach.

### Phase 7 — Equal Divisions (ED / OD / UD)
This phase introduces multiple equal-division families as first-class domains. It integrates them with existing construction and analysis workflows under shared abstractions. The design keeps each family distinct while enabling common tooling.

This unlocks unified handling and analysis of multiplicative, additive, and additive-reciprocal division systems.

### Phase 8 — Temperament and Export
This phase adds temperament mapping and comma handling while preserving symbolic temperament structure. It then connects those structures to output generation for supported tuning formats. Reproducibility remains a core requirement for generated outputs.

This unlocks end-to-end workflows from symbolic temperament concepts to practical interchange formats.

## Current Status
Phases 0 and 1 are complete. Phases 2 through 8 are upcoming.

## Looking Ahead
Later phases combine symbolic interval representation, exact classification, explicit evaluation, scale construction, and cross-family analysis into a unified xenharmonic toolkit. Together, these stages build toward deeper scale analysis, broader equal-division support, temperament workflows, and wider exploration of xenharmonic musical structures.
