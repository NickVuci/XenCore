# B.02.6b — Exact phase and alignment mathematics

## Scope and verified baseline
B.02.6a commit 78885afd2adda4081714a514bba8ca872cd5b31a passed [Core](https://github.com/NickVuci/xen-tun-core/actions/runs/47422420892) and [Workstation](https://github.com/NickVuci/xen-tun-core/actions/runs/47422420970) verification, including unit/build, browser, required configured audio and portable release. B.02.5b also passed. No UI, project serialization, tempo, musical event or audio changes in this stage.

## Exact semantics
A labelled periodic source has positive rational period P, signed origin O, and a set of phases in [0,P). Its guides occur at O + phase + kP for any integer k. Common repetition period is LCM of reduced numerators divided by GCD of reduced denominators; it need not be the smallest period of unlabelled geometry. It is independent of origins and is not a guarantee of coincidence. Empty input has no distinguished repetition period.

For each pair of rational congruences, scale all periods and origins to exact common integer denominator D. Intersect x=a (mod m) and x=b (mod n) only if gcd(m,n) divides b-a; solve the reduced coprime congruence by extended Euclid, returning the unique canonical residue modulo lcm(m,n). Fold across sources. This is a direct derivation of generalized Chinese remainder arithmetic, not a perceptual claim. Negative positions use Euclidean modulo and floor; no floating point or enumeration of supercycles.

Guide coincidences are union of selected level phases within each grid, then intersection across every selected grid. One selected grid returns its own guide families; none returns no results, not a universal continuous alignment. Cycle-start alignment selects only implicit cycle starts; distinct phases can prevent cycle starts aligning even when internal guides coincide. Returned families have one common labelled repetition period; preserve all qualified members, phases and accents (including null vs zero). Signed cycle indices realized per occurrence. No implicit musical events.

## Bounds and query design
32 grid/source maximum inherited. New alignment arithmetic caps reduced numerator/denominator and scaled integer sizes at 4096 bits, with raw string length guard; intermediate products of bounded integers can exceed this cap transiently before reduction. Phase preprocessing and compatible-family merge work bounded by 262144 counted operations/member copies; intermediate family count capped at 16384, candidate pairing bucketed by residue mod gcd to avoid incompatible Cartesian scans. Bounds may reject even if final output would be small; reject explicitly, not partial. Range preflight counts occurrences and member records via signed integer floor/ceil, caps results at 65536 (default 4096) and members at 262144. Nearest/directional queries inspect neighboring occurrences of each family, inclusive, earlier ties default. No giant common-cycle allocation. Existing v1 and collection APIs unchanged; additive selector resolver shares validation.

## Verification
Eight new Node test groups cover rational repetition, generalized CRT, cycle alignment, guide families and identity, empty/incompatible cases, bounded queries, huge indices, exhaustive independent quarter-unit CRT enumeration, and independent three-grid phase/range/directional oracle. Full CI required; implementation commit initially pending. No new perceptual or playback claims. Next: B.02.6c generalized rhythmic pattern construction.

### Independent fixture audit
The initial hand-computed expected phase 7/4 was incorrect. For periods 3/2 and 5/4 with origins 1/4 and -1/4, the canonical common phase is 19/4: in quarter-beat units, 19 = 1 + 3*6 = -1 + 4*5. Corrected the fixture and added direct divisibility assertions without altering solver logic. Added tests for internal guide coincidence despite incompatible cycle starts, three-source rational CRT with an independent twelfth-beat oracle, and arithmetic size rejection. Ten new test groups in total; full CI pending.

## Final acceptance
Verified corrective commit `dd510af86a1453aad1e98c7a6e66baf8c4187350`: [Core](https://github.com/NickVuci/xen-tun-core/actions/runs/47423580970) and [Workstation](https://github.com/NickVuci/xen-tun-core/actions/runs/47423580917) passed. No outstanding mandatory failures. Ten alignment and seven collection test groups passed direct execution; an additional independent mixed-denominator enumeration of 300 cases agreed with the solver (63 compatible, 237 incompatible).
