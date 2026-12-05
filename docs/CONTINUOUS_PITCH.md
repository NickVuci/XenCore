# B.01.2 — Continuous pitch foundation

## Contract

All pitch coordinates are finite numbers measured in cents above **1 Hz**:
p = 1200 log2(f / 1 Hz). This is an absolute coordinate, not a tonic or
a requirement for octave equivalence. Frequencies and evaluated ratios are
strictly positive finite numbers. Cents intervals can be negative or zero.
A repeating period is strictly positive in cents (ratio greater than 1).

This module is explicitly numerical. Exact rational and symbolic intervals
remain in the existing core. Do not round coordinates to display precision
or replace exact interval metadata with numerical results.

## Public API (root entry point)

| Function | Arguments / result |
| --- | --- |
| hzToPitch | Hz -> absolute cents |
| pitchToHz | absolute cents -> Hz |
| ratioToCents | positive numerical ratio -> cents |
| centsToRatio | cents -> numerical ratio |
| hzToRelativePitch | Hz, root Hz -> signed cents relative to root |
| relativePitchToHz | relative cents, root Hz -> Hz |
| intervalBetween | from pitch, to pitch -> signed cents |
| transpose | pitch, interval cents -> pitch |
| interpolatePitch | from, to, fraction in [0, 1] -> pitch |
| periodPitch | root pitch, period cents, safe integer index -> pitch |
| reduceToPeriod | pitch, root pitch, period cents -> root-relative class in [0, P) |
| nearestPeriodPitch | pitch, root pitch, period cents -> {index, pitch}; midpoint ties upward |
| periodGuidesInRange | min pitch, max pitch, root pitch, period cents, optional maxGuides -> ascending inclusive guides |

Guide requests default to 4096 results, with an absolute configurable limit
of 100000. Excessively dense ranges, unsafe indices, invalid values and
unrepresentable output are rejected with InvariantViolationError. This is
not an audio bandwidth policy. Floating-point boundaries use numerical
coordinates, not symbolic equality. Extremely large or small positive values
may not survive log/exp round trips at the limits of IEEE-754.

## Example

```ts
import {
  hzToPitch, pitchToHz, ratioToCents, periodGuidesInRange,
  nearestPeriodPitch, parseFraction, ratioToApproxNumber,
} from 'xen-tune-core';

const root = hzToPitch(220);
const period = ratioToCents(ratioToApproxNumber(parseFraction('3/2')));
const drawn = hzToPitch(317.25);
const guides = periodGuidesInRange(hzToPitch(100), hzToPitch(900), root, period);
const locked = nearestPeriodPitch(drawn, root, period);
console.log(pitchToHz(locked.pitch)); // approximately 330 Hz
```

Store drawn event pitches as absolute coordinates. Root and period are separate
settings. Enabling snap or changing settings never mutates an existing event;
the caller explicitly applies the returned coordinate for new drawing or
deliberate retuning. A linearly interpolated pitch corresponds to exponential
frequency interpolation; scheduling that curve is B.01.3.

## Scope and validation

No new dependencies; no changes to the exact arithmetic contracts. No audio,
UI, scale-template, temperament or composition implementation in this milestone.
The new Vitest suite exercises conversions, signed intervals, interpolation,
non-octave periods, negative indices, snapping, bounds, and invalid inputs.
Run npm ci, npm run typecheck, npm run build, npm run build:web, npm test.
The committed browser bundle must expose the same API as the TypeScript source.
