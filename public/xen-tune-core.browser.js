// src/core/bigint.ts
var abs = (a) => {
  return a < 0n ? -a : a;
};
var gcd = (a, b) => {
  let x = abs(a);
  let y = abs(b);
  while (y !== 0n) {
    const remainder = x % y;
    x = y;
    y = remainder;
  }
  return x;
};
var lcm = (a, b) => {
  if (a === 0n || b === 0n) {
    return 0n;
  }
  const divisor = gcd(a, b);
  return abs(a / divisor * b);
};
var normalizeSign = (num, den) => {
  if (den < 0n) {
    return { num: -num, den: -den };
  }
  return { num, den };
};

// src/core/errors.ts
var InvariantViolationError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "InvariantViolationError";
  }
};
var NonExactOperationError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "NonExactOperationError";
  }
};

// src/core/bigRational.ts
var RATIONAL_DOCUMENT_LIMITS = Object.freeze({ intermediateBits: 16384, workBits: 536870912 });
var rationalDocumentWork = null;
function withRationalDocumentBudget(operation) {
  if (rationalDocumentWork !== null || typeof operation !== "function") throw new InvariantViolationError("Invalid or nested rational document budget.");
  rationalDocumentWork = 0;
  try {
    const result = operation();
    if (result && typeof result.then === "function") throw new InvariantViolationError("Rational document budget must be synchronous.");
    return result;
  } finally {
    rationalDocumentWork = null;
  }
}
function rdBits(n2) {
  return (n2 < 0n ? -n2 : n2).toString(2).length;
}
function rdCharge(cost) {
  if (rationalDocumentWork === null) return;
  rationalDocumentWork += cost;
  if (rationalDocumentWork > RATIONAL_DOCUMENT_LIMITS.workBits) throw new InvariantViolationError("Rational document arithmetic work limit exceeded.");
}
function rdSize(...values) {
  if (rationalDocumentWork === null) return;
  const bits = values.map(rdBits);
  if (bits.some((n2) => n2 > RATIONAL_DOCUMENT_LIMITS.intermediateBits)) throw new InvariantViolationError("Rational document intermediate size limit exceeded.");
  rdCharge(bits.reduce((a, b) => a + b, 0));
}
function rdBinary(a, b) {
  if (rationalDocumentWork === null) return;
  rdSize(a.num, a.den, b.num, b.den);
  const max = Math.max(rdBits(a.num) + rdBits(b.den), rdBits(b.num) + rdBits(a.den), rdBits(a.num) + rdBits(b.num), rdBits(a.den) + rdBits(b.den)) + 1;
  if (max > RATIONAL_DOCUMENT_LIMITS.intermediateBits) throw new InvariantViolationError("Rational document intermediate size limit exceeded.");
}
function rdGcd(a, b) {
  if (rationalDocumentWork === null) return gcd(a, b);
  rdSize(a, b);
  while (b !== 0n) {
    rdCharge(rdBits(a) + rdBits(b));
    const r = a % b;
    a = b;
    b = r;
  }
  return a;
}
var BigRational = class _BigRational {
  constructor(num, den) {
    this._num = num;
    this._den = den;
  }
  static from(num, den = 1n) {
    rdSize(num, den);
    if (den === 0n) {
      throw new InvariantViolationError("Denominator must not be zero.");
    }
    const signed = normalizeSign(num, den);
    if (signed.num === 0n) {
      return new _BigRational(0n, 1n);
    }
    const divisor = rdGcd(abs(signed.num), signed.den);
    return new _BigRational(signed.num / divisor, signed.den / divisor);
  }
  static fromInt(value) {
    if (typeof value === "number") {
      if (!Number.isSafeInteger(value)) {
        throw new NonExactOperationError("Number input must be a safe integer.");
      }
      return _BigRational.from(BigInt(value));
    }
    return _BigRational.from(value);
  }
  get num() {
    return this._num;
  }
  get den() {
    return this._den;
  }
  add(other) {
    rdBinary(this, other);
    return _BigRational.from(
      this._num * other._den + other._num * this._den,
      this._den * other._den
    );
  }
  sub(other) {
    rdBinary(this, other);
    return _BigRational.from(
      this._num * other._den - other._num * this._den,
      this._den * other._den
    );
  }
  mul(other) {
    rdBinary(this, other);
    const g1 = rdGcd(abs(this._num), other._den);
    const g2 = rdGcd(abs(other._num), this._den);
    const leftNum = this._num / g1;
    const rightDen = other._den / g1;
    const rightNum = other._num / g2;
    const leftDen = this._den / g2;
    return _BigRational.from(leftNum * rightNum, leftDen * rightDen);
  }
  div(other) {
    rdBinary(this, other);
    if (other._num === 0n) {
      throw new InvariantViolationError("Division by zero.");
    }
    const g1 = rdGcd(abs(this._num), abs(other._num));
    const g2 = rdGcd(this._den, other._den);
    const leftNum = this._num / g1;
    const rightNum = other._num / g1;
    const leftDen = this._den / g2;
    const rightDen = other._den / g2;
    return _BigRational.from(leftNum * rightDen, leftDen * rightNum);
  }
  neg() {
    return new _BigRational(-this._num, this._den);
  }
  inv() {
    if (this._num === 0n) {
      throw new InvariantViolationError("Cannot invert zero.");
    }
    return _BigRational.from(this._den, this._num);
  }
  abs() {
    if (this._num >= 0n) {
      return this;
    }
    return new _BigRational(-this._num, this._den);
  }
  cmp(other) {
    rdBinary(this, other);
    const left = this._num * other._den;
    const right = other._num * this._den;
    if (left < right) {
      return -1;
    }
    if (left > right) {
      return 1;
    }
    return 0;
  }
  eq(other) {
    return this.cmp(other) === 0;
  }
  toFractionString() {
    return `${this._num}/${this._den}`;
  }
  toString() {
    return this.toFractionString();
  }
};

// src/core/types.ts
function isPositiveRational(value) {
  return value.num > 0n;
}
function isNonUnisonPeriod(value) {
  return value.num !== value.den;
}
function makeRationalExpr(value) {
  if (!isPositiveRational(value)) {
    throw new InvariantViolationError(
      "Symbolic rational interval expressions must be strictly positive."
    );
  }
  return {
    kind: "rational",
    value
  };
}
function makeEdStepExpr(steps, divisions, period) {
  if (divisions < 1n) {
    throw new InvariantViolationError(
      "ED-step symbolic expressions require divisions >= 1."
    );
  }
  if (!isPositiveRational(period)) {
    throw new InvariantViolationError(
      "ED-step symbolic expressions require a strictly positive period."
    );
  }
  if (!isNonUnisonPeriod(period)) {
    throw new InvariantViolationError(
      "ED-step symbolic expressions require a non-unison period (not 1/1)."
    );
  }
  return {
    kind: "edStep",
    steps,
    divisions,
    period
  };
}
function makeMulExpr(factors) {
  if (factors.length < 1) {
    throw new InvariantViolationError(
      "Multiplicative symbolic expressions require at least one factor."
    );
  }
  return {
    kind: "mul",
    factors: [...factors]
  };
}
function makePowExpr(base, exponent) {
  if (exponent === 0n) {
    throw new InvariantViolationError(
      "Power symbolic expressions require a non-zero exponent."
    );
  }
  return {
    kind: "pow",
    base,
    exponent
  };
}
function isIntervalExpr(value) {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const raw = value;
  if (typeof raw.kind !== "string") {
    return false;
  }
  if (raw.kind === "rational") {
    const rationalValue = value.value;
    return rationalValue instanceof BigRational && isPositiveRational(rationalValue);
  }
  if (raw.kind === "edStep") {
    const candidate = value;
    return typeof candidate.steps === "bigint" && typeof candidate.divisions === "bigint" && candidate.divisions >= 1n && candidate.period instanceof BigRational && isPositiveRational(candidate.period) && isNonUnisonPeriod(candidate.period);
  }
  if (raw.kind === "mul") {
    const candidate = value;
    if (!Array.isArray(candidate.factors) || candidate.factors.length < 1) {
      return false;
    }
    return candidate.factors.every((factor) => isIntervalExpr(factor));
  }
  if (raw.kind === "pow") {
    const candidate = value;
    return typeof candidate.exponent === "bigint" && candidate.exponent !== 0n && isIntervalExpr(candidate.base);
  }
  return false;
}

// src/core/equality.ts
function structuralKeyFromCanonical(expr) {
  if (expr.kind === "rational") {
    return `r(${expr.value.num.toString()}/${expr.value.den.toString()})`;
  }
  if (expr.kind === "edStep") {
    return `e(${expr.steps.toString()}/${expr.divisions.toString()}@${expr.period.num.toString()}/${expr.period.den.toString()})`;
  }
  if (expr.kind === "pow") {
    return `p(${structuralKeyFromCanonical(expr.base)}^${expr.exponent.toString()})`;
  }
  return `m(${expr.factors.map((factor) => structuralKeyFromCanonical(factor)).join("*")})`;
}
function compareLexicographic(a, b) {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}
function canonicalizeMulFactors(factors) {
  const flattened = [];
  for (const factor of factors) {
    const canonicalFactor = canonicalizeIntervalExpr(factor);
    if (canonicalFactor.kind === "mul") {
      flattened.push(...canonicalFactor.factors);
      continue;
    }
    flattened.push(canonicalFactor);
  }
  const sorted = [...flattened].sort(
    (left, right) => compareLexicographic(
      structuralKeyFromCanonical(left),
      structuralKeyFromCanonical(right)
    )
  );
  if (sorted.length === 1) {
    const single = sorted[0];
    if (single === void 0) {
      throw new InvariantViolationError(
        "Canonicalization failed to preserve multiplicative factor."
      );
    }
    return single;
  }
  return makeMulExpr(sorted);
}
function canonicalizePow(base, exponent) {
  let currentBase = canonicalizeIntervalExpr(base);
  let currentExponent = exponent;
  while (currentBase.kind === "pow") {
    currentExponent *= currentBase.exponent;
    currentBase = currentBase.base;
  }
  return makePowExpr(currentBase, currentExponent);
}
function canonicalizeIntervalExpr(expr) {
  if (expr.kind === "rational") {
    return makeRationalExpr(expr.value);
  }
  if (expr.kind === "edStep") {
    return makeEdStepExpr(expr.steps, expr.divisions, expr.period);
  }
  if (expr.kind === "mul") {
    return canonicalizeMulFactors(expr.factors);
  }
  return canonicalizePow(expr.base, expr.exponent);
}
function intervalExprStructuralKey(expr) {
  const canonical = canonicalizeIntervalExpr(expr);
  return structuralKeyFromCanonical(canonical);
}
function equalIntervalExpr(a, b) {
  return intervalExprStructuralKey(a) === intervalExprStructuralKey(b);
}
function compareIntervalExprStructural(a, b) {
  return compareLexicographic(
    intervalExprStructuralKey(a),
    intervalExprStructuralKey(b)
  );
}

// src/core/hash.ts
var FNV64_OFFSET_BASIS = 0xcbf29ce484222325n;
var FNV64_PRIME = 0x100000001b3n;
var U64_MASK = 0xffffffffffffffffn;
function fnv1a64(input) {
  const bytes = new TextEncoder().encode(input);
  let hash = FNV64_OFFSET_BASIS;
  for (const byte of bytes) {
    hash ^= BigInt(byte);
    hash = hash * FNV64_PRIME & U64_MASK;
  }
  return hash;
}
function stableHashString(input) {
  return fnv1a64(input).toString(16).padStart(16, "0");
}
function stableHashMonzoShape(basisPrimes, exponents) {
  if (basisPrimes.length !== exponents.length) {
    throw new InvariantViolationError(
      "Monzo hash requires basis and exponent vectors of equal length."
    );
  }
  const canonicalParts = [];
  for (let i = 0; i < basisPrimes.length; i += 1) {
    const prime = basisPrimes[i];
    const exponent = exponents[i];
    if (prime === void 0 || exponent === void 0) {
      throw new InvariantViolationError(
        "Monzo hash encountered undefined basis or exponent entries."
      );
    }
    canonicalParts.push(`${prime.toString()}:${exponent.toString()}`);
  }
  return stableHashString(`monzo|${canonicalParts.join("|")}`);
}
function stableHashIntervalExpr(expr) {
  return stableHashString(`expr|${intervalExprStructuralKey(expr)}`);
}

// src/core/intervalSet.ts
function intervalStructuralKey(interval) {
  if (interval.num <= 0n) {
    throw new InvariantViolationError(
      "Exact interval sets are defined only for strictly positive intervals."
    );
  }
  return `${interval.num.toString()}/${interval.den.toString()}`;
}
function compareStructural(a, b) {
  if (a.num < b.num) {
    return -1;
  }
  if (a.num > b.num) {
    return 1;
  }
  if (a.den < b.den) {
    return -1;
  }
  if (a.den > b.den) {
    return 1;
  }
  return 0;
}
function compareNumeric(a, b) {
  return a.cmp(b);
}
function canonicalizeExactIntervalSet(intervals, order = "structural") {
  const dedup = /* @__PURE__ */ new Map();
  for (const interval of intervals) {
    if (interval.num <= 0n) {
      throw new InvariantViolationError(
        "Exact interval sets are defined only for strictly positive intervals."
      );
    }
    const canonical = BigRational.from(interval.num, interval.den);
    const key = intervalStructuralKey(canonical);
    if (!dedup.has(key)) {
      dedup.set(key, canonical);
    }
  }
  const normalized = [...dedup.values()];
  normalized.sort((a, b) => {
    if (order === "numeric") {
      return compareNumeric(a, b);
    }
    return compareStructural(a, b);
  });
  return normalized;
}

// src/core/intervalValue.ts
var INTERVAL_VALUE_LIMITS = Object.freeze({ inputBits: 4096, exponentBits: 256, depth: 64, nodes: 2048, terms: 256, factorWork: 1e5, expandedBits: 65536 });
var ivValues = /* @__PURE__ */ new WeakSet();
var SYMBOLIC_DOCUMENT_LIMITS = Object.freeze({ keys: 16384, terms: 131072, keyChars: 8388608, factorWork: 2e6, comparisons: 1e6, expandedBits: 134217728, latticeWork: 4e6, termWork: 4e6 });
var symbolicBudget = null;
function withSymbolicDocumentBudget(operation) {
  if (symbolicBudget || typeof operation !== "function") ivFail("invalid or nested document budget.");
  symbolicBudget = { work: { factorWork: 0, comparisons: 0, expandedBits: 0, latticeWork: 0, termWork: 0 }, keys: /* @__PURE__ */ new Set(), terms: 0, chars: 0, proven: /* @__PURE__ */ new Set() };
  try {
    const result = operation();
    if (result && typeof result.then === "function") ivFail("document budget must be synchronous.");
    return result;
  } finally {
    symbolicBudget = null;
  }
}
function chargeSymbolicDocumentWork(kind, cost) {
  if (!symbolicBudget) return;
  if (!Number.isSafeInteger(cost) || cost < 0 || !Object.prototype.hasOwnProperty.call(symbolicBudget.work, kind)) ivFail("invalid document work charge.");
  if ((symbolicBudget.work[kind] += cost) > SYMBOLIC_DOCUMENT_LIMITS[kind]) ivFail("document " + kind + " budget exceeded.");
}
function ivDocumentKey(key, count) {
  const b = symbolicBudget;
  if (!b || b.keys.has(key)) return;
  if (b.keys.size >= SYMBOLIC_DOCUMENT_LIMITS.keys || (b.terms += count) > SYMBOLIC_DOCUMENT_LIMITS.terms || (b.chars += key.length) > SYMBOLIC_DOCUMENT_LIMITS.keyChars) ivFail("document interval key budget exceeded.");
  b.keys.add(key);
}
function ivFail(message) {
  throw new InvariantViolationError("Interval value: " + message);
}
function ivBits(n2) {
  return (n2 < 0n ? -n2 : n2).toString(2).length;
}
function ivInt(n2, limit) {
  if (typeof n2 !== "bigint" || ivBits(n2) > limit) ivFail("integer size limit exceeded or invalid integer.");
}
function ivRat(r, limit) {
  if (!(r instanceof BigRational)) ivFail("expected BigRational.");
  ivInt(r.num, limit);
  ivInt(r.den, limit);
  if (r.den <= 0n) ivFail("invalid denominator.");
}
function ivExponent(e) {
  ivRat(e, INTERVAL_VALUE_LIMITS.exponentBits);
  return e;
}
function ivPut(out, p, e) {
  chargeSymbolicDocumentWork("termWork", 1);
  const sum = ivExponent((out.get(p) ?? BigRational.from(0n)).add(e));
  if (sum.num === 0n) out.delete(p);
  else out.set(p, sum);
  if (out.size > INTERVAL_VALUE_LIMITS.terms) ivFail("term limit exceeded.");
}
function ivFinish(out) {
  const terms = Array.from(out, ([prime, exponent]) => {
    const e = BigRational.from(exponent.num, exponent.den);
    Object.freeze(e);
    return Object.freeze({ prime, exponent: e });
  }).sort((a, b) => a.prime < b.prime ? -1 : a.prime > b.prime ? 1 : 0);
  const result = Object.freeze({ terms: Object.freeze(terms) });
  ivValues.add(result);
  return result;
}
function ivCheck(v) {
  if (!ivValues.has(v)) ivFail("expected a normalized value from this module.");
  return v;
}
function ivFactor(n2, weight, out, budget) {
  const tick = () => {
    chargeSymbolicDocumentWork("factorWork", 1);
    if (++budget.work > INTERVAL_VALUE_LIMITS.factorWork) ivFail("factorization work limit exceeded.");
  };
  let d = 2n;
  while (d * d <= n2) {
    tick();
    let k = 0n;
    while (n2 % d === 0n) {
      tick();
      n2 /= d;
      k++;
    }
    if (k) ivPut(out, d, ivExponent(weight.mul(BigRational.from(k))));
    d = d === 2n ? 3n : d + 2n;
  }
  if (n2 > 1n) ivPut(out, n2, weight);
}
function ivVisit(expr, weight, out, budget, depth) {
  if (depth > INTERVAL_VALUE_LIMITS.depth || ++budget.nodes > INTERVAL_VALUE_LIMITS.nodes) ivFail("expression depth or node limit exceeded.");
  if (!expr || typeof expr !== "object") ivFail("invalid expression.");
  if (expr.kind === "rational" || expr.kind === "edStep") {
    const r = expr.kind === "rational" ? expr.value : expr.period;
    ivRat(r, INTERVAL_VALUE_LIMITS.inputBits);
    if (r.num <= 0n) ivFail("ratio must be positive.");
    let w = weight;
    if (expr.kind === "edStep") {
      ivInt(expr.steps, INTERVAL_VALUE_LIMITS.exponentBits);
      ivInt(expr.divisions, INTERVAL_VALUE_LIMITS.exponentBits);
      if (expr.divisions <= 0n || r.num === r.den) ivFail("invalid ED expression.");
      w = ivExponent(weight.mul(BigRational.from(expr.steps, expr.divisions)));
    }
    if (w.num !== 0n) {
      ivFactor(r.num, w, out, budget);
      ivFactor(r.den, w.neg(), out, budget);
    }
  } else if (expr.kind === "mul") {
    if (!Array.isArray(expr.factors) || !expr.factors.length || expr.factors.length > INTERVAL_VALUE_LIMITS.nodes - budget.nodes) ivFail("invalid product or node limit exceeded.");
    for (const f of expr.factors) ivVisit(f, weight, out, budget, depth + 1);
  } else if (expr.kind === "pow") {
    ivInt(expr.exponent, INTERVAL_VALUE_LIMITS.exponentBits);
    if (expr.exponent === 0n) ivFail("expression power must be nonzero.");
    ivVisit(expr.base, ivExponent(weight.mul(BigRational.from(expr.exponent))), out, budget, depth + 1);
  } else ivFail("unsupported expression kind.");
}
function normalizeIntervalValue(expr) {
  const out = /* @__PURE__ */ new Map();
  ivVisit(expr, BigRational.from(1n), out, { work: 0, nodes: 0 }, 0);
  return ivFinish(out);
}
function intervalValueKey(value) {
  const terms = ivCheck(value).terms;
  chargeSymbolicDocumentWork("termWork", terms.length);
  return terms.map((t) => t.prime.toString() + ":" + t.exponent.toFractionString()).join(";");
}
function equalIntervalValues(a, b) {
  return intervalValueKey(a) === intervalValueKey(b);
}
function composeIntervalValues(a, b) {
  const out = /* @__PURE__ */ new Map();
  for (const v of [ivCheck(a), ivCheck(b)]) for (const t of v.terms) ivPut(out, t.prime, t.exponent);
  return ivFinish(out);
}
function powerIntervalValue(value, exponent) {
  ivExponent(exponent);
  const out = /* @__PURE__ */ new Map();
  for (const t of ivCheck(value).terms) ivPut(out, t.prime, ivExponent(t.exponent.mul(exponent)));
  return ivFinish(out);
}
function invertIntervalValue(value) {
  return powerIntervalValue(value, BigRational.from(-1n));
}
function divideIntervalValues(a, b) {
  return composeIntervalValues(a, invertIntervalValue(b));
}
function ivExpand(value, denominator) {
  let bits = 0n;
  const powers = ivCheck(value).terms.map((t) => {
    const e = t.exponent;
    if (denominator % e.den !== 0n) throw new NonExactOperationError("Interval value is not rational.");
    const k = e.num * (denominator / e.den);
    bits += BigInt(ivBits(t.prime)) * (k < 0n ? -k : k);
    if (bits > BigInt(INTERVAL_VALUE_LIMITS.expandedBits)) ivFail("expanded integer size limit exceeded.");
    return { prime: t.prime, k };
  });
  chargeSymbolicDocumentWork("expandedBits", Number(bits));
  let num = 1n, den = 1n;
  for (const { prime, k } of powers) {
    if (k > 0n) num *= prime ** k;
    else den *= prime ** -k;
  }
  return BigRational.from(num, den);
}
function intervalValueToRational(value) {
  return ivExpand(value, 1n);
}
function ivGcd(a, b) {
  while (b) {
    const r = a % b;
    a = b;
    b = r;
  }
  return a;
}
function ivCertainSign(q2) {
  const terms = q2.terms, up = terms.every((t) => t.exponent.num > 0n), down = terms.every((t) => t.exponent.num < 0n);
  if (up) return 1;
  if (down) return -1;
  let sum = 0, magnitude = 0;
  for (const t of terms) {
    const term = Number(t.exponent.num) / Number(t.exponent.den) * Math.log2(Number(t.prime));
    sum += term;
    magnitude += Math.abs(term);
  }
  const bound = (64 + 4 * terms.length) * Number.EPSILON * magnitude;
  return Number.isFinite(magnitude) && Math.abs(sum) > bound ? sum > 0 ? 1 : -1 : 0;
}
function compareIntervalValues(a, b) {
  chargeSymbolicDocumentWork("comparisons", 1);
  if (equalIntervalValues(a, b)) return 0;
  const q2 = divideIntervalValues(a, b), sign = ivCertainSign(q2);
  let common = 1n;
  if (sign) return sign;
  for (const t of q2.terms) {
    common = common / ivGcd(common, t.exponent.den) * t.exponent.den;
    ivInt(common, INTERVAL_VALUE_LIMITS.exponentBits);
  }
  return ivExpand(q2, common).cmp(BigRational.from(1n));
}
function evaluateIntervalValueCents(value) {
  let sum = 0, correction = 0, magnitude = 0;
  const v = ivCheck(value);
  chargeSymbolicDocumentWork("termWork", v.terms.length);
  for (const t of v.terms) {
    const term = Number(t.exponent.num) / Number(t.exponent.den) * Math.log2(Number(t.prime));
    const next = sum + term;
    correction += Math.abs(sum) >= Math.abs(term) ? sum - next + term : term - next + sum;
    sum = next;
    magnitude += Math.abs(term);
  }
  const log = sum + correction, cents = 1200 * log;
  if (!Number.isFinite(cents) || v.terms.length && Math.abs(log) <= 64 * Number.EPSILON * magnitude) ivFail("numerical evaluation loses precision.");
  return cents === 0 ? 0 : cents;
}
function evaluateIntervalValueRatio(value) {
  const cents = evaluateIntervalValueCents(value), ratio = 2 ** (cents / 1200);
  if (!Number.isFinite(ratio) || ratio <= 0 || ratio === 1 && cents !== 0) ivFail("ratio outside numerical range or precision.");
  return ratio;
}
function parseIntervalValueKeys(keys) {
  if (!Array.isArray(keys) || keys.length > 513) ivFail("value key batch limit exceeded.");
  const budget = { work: 0, nodes: 0 }, proven = symbolicBudget?.proven ?? /* @__PURE__ */ new Set(), values = [];
  let total = 0, chars = 0;
  for (const key of keys) {
    if (typeof key !== "string" || (chars += key.length) > 1048576) ivFail("value key text limit exceeded.");
    const out = /* @__PURE__ */ new Map();
    const parts = key === "" ? [] : key.split(";");
    if (parts.length > INTERVAL_VALUE_LIMITS.terms || (total += parts.length) > 4096) ivFail("value key term limit exceeded.");
    ivDocumentKey(key, parts.length);
    let previous = 1n;
    for (const part of parts) {
      const match = /^([1-9][0-9]{0,1233}):(-?[1-9][0-9]{0,77})\/([1-9][0-9]{0,77})$/.exec(part);
      if (!match) ivFail("invalid canonical value key.");
      const p = BigInt(match[1]), n2 = BigInt(match[2]), d = BigInt(match[3]);
      ivInt(p, INTERVAL_VALUE_LIMITS.inputBits);
      const e = ivExponent(BigRational.from(n2, d));
      if (p <= previous || e.num !== n2 || e.den !== d) ivFail("noncanonical value key.");
      previous = p;
      if (!proven.has(p)) {
        const proof = /* @__PURE__ */ new Map();
        ivFactor(p, BigRational.from(1n), proof, budget);
        if (proof.size !== 1 || proof.get(p)?.num !== 1n) ivFail("value key base is not prime.");
        proven.add(p);
      }
      ivPut(out, p, e);
    }
    values.push(ivFinish(out));
  }
  return Object.freeze(values);
}
function parseIntervalValueKey(key) {
  return parseIntervalValueKeys([key])[0];
}
function normalizeIntervalValues(expressions) {
  if (!Array.isArray(expressions) || expressions.length > 513) ivFail("normalization batch limit exceeded.");
  const budget = { work: 0, nodes: 0 };
  let total = 0;
  const values = Array.from(expressions, (expr) => {
    const out = /* @__PURE__ */ new Map();
    ivVisit(expr, BigRational.from(1n), out, budget, 0);
    if ((total += out.size) > 4096) ivFail("normalization batch term limit exceeded.");
    return ivFinish(out);
  });
  return Object.freeze(values);
}

// src/convert/exact/edstep.ts
function absBigInt(value) {
  return value < 0n ? -value : value;
}
function powBigInt(base, exponent) {
  let result = 1n;
  let currentBase = base;
  let currentExponent = exponent;
  while (currentExponent > 0n) {
    if (currentExponent % 2n === 1n) {
      result *= currentBase;
    }
    currentBase *= currentBase;
    currentExponent /= 2n;
  }
  return result;
}
function powRationalInteger(base, exponent) {
  if (exponent === 0n) {
    return BigRational.from(1n, 1n);
  }
  let currentExponent = absBigInt(exponent);
  let currentBase = base;
  let result = BigRational.from(1n, 1n);
  while (currentExponent > 0n) {
    if (currentExponent % 2n === 1n) {
      result = result.mul(currentBase);
    }
    currentBase = currentBase.mul(currentBase);
    currentExponent /= 2n;
  }
  return exponent > 0n ? result : result.inv();
}
function integerNthRootExact(value, degree) {
  if (degree <= 0n) {
    throw new InvariantViolationError("Root degree must be >= 1.");
  }
  if (value < 1n) {
    throw new InvariantViolationError("Root input must be >= 1.");
  }
  if (value === 1n || degree === 1n) {
    return value;
  }
  if (degree >= BigInt(value.toString(2).length)) return null;
  let low = 1n;
  let high = 1n << (BigInt(value.toString(2).length) + degree - 1n) / degree;
  while (low <= high) {
    const mid = (low + high) / 2n;
    const powered = powBigInt(mid, degree);
    if (powered === value) {
      return mid;
    }
    if (powered < value) {
      low = mid + 1n;
    } else {
      high = mid - 1n;
    }
  }
  return null;
}
function isEdStepExactlyConvertible(edStep) {
  try {
    edStepToRationalExact(edStep);
    return true;
  } catch (error) {
    if (error instanceof NonExactOperationError || error instanceof InvariantViolationError) {
      return false;
    }
    throw error;
  }
}
function edStepToRationalExact(edStep) {
  if (edStep.divisions < 1n) {
    throw new InvariantViolationError("ED-step conversion requires divisions >= 1.");
  }
  if (edStep.period.num <= 0n) {
    throw new InvariantViolationError("ED-step conversion requires a strictly positive period.");
  }
  const common = gcd(absBigInt(edStep.steps), edStep.divisions);
  const reducedSteps = edStep.steps / common;
  const reducedDivisions = edStep.divisions / common;
  if (reducedDivisions === 1n) {
    return powRationalInteger(edStep.period, reducedSteps);
  }
  const rootNum = integerNthRootExact(edStep.period.num, reducedDivisions);
  const rootDen = integerNthRootExact(edStep.period.den, reducedDivisions);
  if (rootNum === null || rootDen === null) {
    throw new NonExactOperationError(
      "ED-step expression is not exactly representable as a rational interval."
    );
  }
  const root = BigRational.from(rootNum, rootDen);
  return powRationalInteger(root, reducedSteps);
}

// src/convert/exact/predicates.ts
function absBigInt2(value) {
  return value < 0n ? -value : value;
}
function powRationalInteger2(base, exponent) {
  if (exponent === 0n) {
    return BigRational.from(1n, 1n);
  }
  let currentExponent = absBigInt2(exponent);
  let currentBase = base;
  let result = BigRational.from(1n, 1n);
  while (currentExponent > 0n) {
    if (currentExponent % 2n === 1n) {
      result = result.mul(currentBase);
    }
    currentBase = currentBase.mul(currentBase);
    currentExponent /= 2n;
  }
  return exponent > 0n ? result : result.inv();
}
function evaluateIntervalExprExactly(expr) {
  try {
    return evaluateRationalTree(expr);
  } catch (error) {
    if (!(error instanceof NonExactOperationError) || expr.kind === "edStep") throw error;
    return intervalValueToRational(normalizeIntervalValue(expr));
  }
}
function evaluateRationalTree(expr) {
  if (expr.kind === "rational") {
    return expr.value;
  }
  if (expr.kind === "edStep") {
    return edStepToRationalExact(expr);
  }
  if (expr.kind === "mul") {
    if (expr.factors.length < 1) {
      throw new InvariantViolationError(
        "Exact interval evaluation requires at least one multiplicative factor."
      );
    }
    let result = BigRational.from(1n, 1n);
    for (const factor of expr.factors) {
      result = result.mul(evaluateRationalTree(factor));
    }
    return result;
  }
  if (expr.exponent === 0n) {
    throw new InvariantViolationError(
      "Exact interval evaluation rejects zero-power symbolic expressions."
    );
  }
  return powRationalInteger2(evaluateRationalTree(expr.base), expr.exponent);
}
function isIntervalExprExactlyEvaluable(expr) {
  try {
    evaluateIntervalExprExactly(expr);
    return true;
  } catch (error) {
    if (error instanceof NonExactOperationError || error instanceof InvariantViolationError) {
      return false;
    }
    throw error;
  }
}

// src/eval/evaluator.ts
function absNumber(value) {
  return value < 0 ? -value : value;
}
function assertFinitePositive(value, label) {
  if (!Number.isFinite(value) || value <= 0) {
    throw new InvariantViolationError(`${label} must be a finite number > 0.`);
  }
}
function normalizeNegativeZero(input) {
  return /^-0(?:\.0+)?$/.test(input) ? input.slice(1) : input;
}
function stripLeadingZeros(input) {
  const normalized = input.replace(/^0+(?=\d)/, "");
  return normalized.length === 0 ? "0" : normalized;
}
function toPlainNumberString(input) {
  if (!Number.isFinite(input)) {
    throw new InvariantViolationError("Plain-number formatting requires a finite value.");
  }
  const normalizedZero = Object.is(input, -0) ? 0 : input;
  const raw = normalizedZero.toString();
  if (!/[eE]/.test(raw)) {
    return raw;
  }
  const exponentMatch = raw.match(/^([+-]?)(\d+)(?:\.(\d+))?[eE]([+-]?\d+)$/);
  if (exponentMatch === null) {
    throw new InvariantViolationError("Could not parse exponential number notation.");
  }
  const sign = exponentMatch[1] ?? "";
  const integerPart = exponentMatch[2] ?? "0";
  const fractionalPart = exponentMatch[3] ?? "";
  const exponentPart = exponentMatch[4];
  if (exponentPart === void 0) {
    throw new InvariantViolationError("Missing exponent in exponential number notation.");
  }
  const exponent = Number(exponentPart);
  const digits = `${integerPart}${fractionalPart}`;
  const decimalIndex = integerPart.length;
  const shiftedIndex = decimalIndex + exponent;
  if (shiftedIndex <= 0) {
    const zeros = "0".repeat(-shiftedIndex);
    return `${sign}0.${zeros}${stripLeadingZeros(digits)}`;
  }
  if (shiftedIndex >= digits.length) {
    const zeros = "0".repeat(shiftedIndex - digits.length);
    return `${sign}${stripLeadingZeros(digits)}${zeros}`;
  }
  const whole = stripLeadingZeros(digits.slice(0, shiftedIndex));
  const fraction = digits.slice(shiftedIndex);
  return `${sign}${whole}.${fraction}`;
}
function toPlainIntegerString(input) {
  const asPlain = toPlainNumberString(input);
  const [whole] = asPlain.split(".");
  if (whole === void 0 || whole.length === 0) {
    return "0";
  }
  return whole === "-0" ? "0" : whole;
}
function parseIntegerField(value, min, label) {
  if (!Number.isInteger(value) || value < min) {
    throw new InvariantViolationError(`${label} must be an integer >= ${min.toString()}.`);
  }
}
function roundToIntegerWithMode(value, mode) {
  const epsilon = 1e-12;
  if (mode === "floor") {
    return Math.floor(value);
  }
  if (mode === "ceil") {
    return Math.ceil(value);
  }
  if (mode === "trunc") {
    return value < 0 ? Math.ceil(value) : Math.floor(value);
  }
  if (mode === "halfUp") {
    return value >= 0 ? Math.floor(value + 0.5) : Math.ceil(value - 0.5);
  }
  const base = Math.floor(value);
  const fraction = value - base;
  if (fraction < 0.5 - epsilon) {
    return base;
  }
  if (fraction > 0.5 + epsilon) {
    return base + 1;
  }
  return base % 2 === 0 ? base : base + 1;
}
function formatFixed(value, decimals, rounding) {
  const scale = 10 ** decimals;
  if (!Number.isFinite(scale) || scale <= 0) {
    throw new InvariantViolationError("Precision scale overflow during fixed rounding.");
  }
  const roundedInteger = roundToIntegerWithMode(value * scale, rounding);
  const sign = roundedInteger < 0 ? "-" : "";
  const absoluteDigits = toPlainIntegerString(absNumber(roundedInteger));
  if (decimals === 0) {
    return normalizeNegativeZero(`${sign}${absoluteDigits}`);
  }
  const padded = absoluteDigits.padStart(decimals + 1, "0");
  const splitIndex = padded.length - decimals;
  const whole = padded.slice(0, splitIndex);
  const fraction = padded.slice(splitIndex);
  return normalizeNegativeZero(`${sign}${whole}.${fraction}`);
}
function formatSignificant(value, digits, rounding) {
  if (value === 0) {
    return "0";
  }
  const magnitude = Math.floor(Math.log10(absNumber(value)));
  const decimals = digits - magnitude - 1;
  if (decimals >= 0) {
    return formatFixed(value, decimals, rounding);
  }
  const coarseScale = 10 ** -decimals;
  if (!Number.isFinite(coarseScale) || coarseScale <= 0) {
    throw new InvariantViolationError("Precision scale overflow during significant rounding.");
  }
  const roundedInteger = roundToIntegerWithMode(value / coarseScale, rounding);
  const rounded = roundedInteger * coarseScale;
  return normalizeNegativeZero(toPlainIntegerString(rounded));
}
function validateUniversalFormatOptions(options) {
  if (options.precision.kind === "fixed") {
    parseIntegerField(options.precision.decimals, 0, "Fixed precision decimals");
    return;
  }
  parseIntegerField(options.precision.digits, 1, "Significant precision digits");
}
function ratioToApproxNumber(value) {
  const numerator = Number(value.num);
  const denominator = Number(value.den);
  if (Number.isFinite(numerator) && Number.isFinite(denominator)) {
    const numeric2 = numerator / denominator;
    assertFinitePositive(numeric2, "Ratio value");
    return numeric2;
  }
  const n2 = value.num, d = value.den;
  if (n2 <= 0n) throw new InvariantViolationError("Ratio value must be positive.");
  let exponent = n2.toString(2).length - d.toString(2).length;
  if (exponent > 1024 || exponent < -1075)
    throw new InvariantViolationError("Ratio value is outside numerical range.");
  if (exponent >= 0 ? n2 < d << BigInt(exponent) : n2 << BigInt(-exponent) < d) exponent--;
  if (exponent > 1023 || exponent < -1075)
    throw new InvariantViolationError("Ratio value is outside numerical range.");
  const shift = Math.max(-971, Math.min(1074, 52 - exponent));
  const scaledN = shift >= 0 ? n2 << BigInt(shift) : n2;
  const scaledD = shift < 0 ? d << BigInt(-shift) : d;
  let q2 = scaledN / scaledD;
  const twiceRemainder = 2n * (scaledN % scaledD);
  if (twiceRemainder > scaledD || twiceRemainder === scaledD && q2 % 2n !== 0n) q2++;
  const numeric = Number(q2) * 2 ** -shift;
  assertFinitePositive(numeric, "Ratio value");
  return numeric;
}
function evaluateIntervalExprApproximately(expr) {
  if (expr.kind === "rational") {
    return ratioToApproxNumber(expr.value);
  }
  if (expr.kind === "edStep") {
    const period = ratioToApproxNumber(expr.period);
    const exponent2 = Number(expr.steps) / Number(expr.divisions);
    const value2 = Math.pow(period, exponent2);
    assertFinitePositive(value2, "ED-step evaluation");
    return value2;
  }
  if (expr.kind === "mul") {
    let result = 1;
    for (const factor of expr.factors) {
      result *= evaluateIntervalExprApproximately(factor);
    }
    assertFinitePositive(result, "Multiplicative interval evaluation");
    return result;
  }
  const base = evaluateIntervalExprApproximately(expr.base);
  const exponent = Number(expr.exponent);
  const value = Math.pow(base, exponent);
  assertFinitePositive(value, "Power interval evaluation");
  return value;
}
function evaluateIntervalExprExactlyOrThrow(expr) {
  return evaluateIntervalExprExactly(expr);
}
function formatApproxNumber(value, options) {
  if (!Number.isFinite(value)) {
    throw new InvariantViolationError("Approximate formatting requires a finite value.");
  }
  validateUniversalFormatOptions(options);
  if (options.precision.kind === "fixed") {
    return formatFixed(value, options.precision.decimals, options.rounding);
  }
  return formatSignificant(value, options.precision.digits, options.rounding);
}

// src/basis/primes.ts
function isPrimeBigInt(n2) {
  if (n2 < 2n) {
    return false;
  }
  if (n2 === 2n) {
    return true;
  }
  if (n2 % 2n === 0n) {
    return false;
  }
  for (let divisor = 3n; divisor * divisor <= n2; divisor += 2n) {
    if (n2 % divisor === 0n) {
      return false;
    }
  }
  return true;
}
function primesUpTo(limit) {
  if (limit < 2n) {
    return [];
  }
  const primes = [];
  for (let candidate = 2n; candidate <= limit; candidate += 1n) {
    if (isPrimeBigInt(candidate)) {
      primes.push(candidate);
    }
  }
  return primes;
}
function nextPrimeAfter(n2) {
  if (n2 < 1n) {
    return 2n;
  }
  let candidate = n2 + 1n;
  if (candidate % 2n === 0n) {
    if (candidate === 2n) {
      return 2n;
    }
    candidate += 1n;
  }
  while (!isPrimeBigInt(candidate)) {
    candidate += 2n;
  }
  return candidate;
}

// src/basis/basis.ts
function createPrimeBasis(primes) {
  for (let i = 0; i < primes.length; i += 1) {
    const prime = primes[i];
    if (prime === void 0) {
      throw new InvariantViolationError("Prime basis contains an undefined entry.");
    }
    if (!isPrimeBigInt(prime)) {
      throw new InvariantViolationError(
        `Prime basis entries must be prime integers >= 2; got ${prime.toString()}.`
      );
    }
    if (i > 0) {
      const previous = primes[i - 1];
      if (previous === void 0) {
        throw new InvariantViolationError("Prime basis contains an undefined entry.");
      }
      if (prime <= previous) {
        throw new InvariantViolationError(
          "Prime basis must be strictly ascending with unique entries."
        );
      }
    }
  }
  return { primes: [...primes] };
}
function hasPrimeInBasis(basis, prime) {
  return indexOfPrimeInBasis(basis, prime) >= 0;
}
function indexOfPrimeInBasis(basis, prime) {
  let low = 0;
  let high = basis.primes.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate = basis.primes[mid];
    if (candidate === void 0) {
      throw new InvariantViolationError("Prime basis lookup encountered undefined entry.");
    }
    if (candidate === prime) {
      return mid;
    }
    if (candidate < prime) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return -1;
}
function extendPrimeBasis(basis, extraPrimes) {
  if (extraPrimes.length === 0) {
    return createPrimeBasis(basis.primes);
  }
  const merged = [...basis.primes];
  for (const prime of extraPrimes) {
    if (!isPrimeBigInt(prime)) {
      throw new InvariantViolationError(
        `Only prime values can extend a basis; got ${prime.toString()}.`
      );
    }
    if (!merged.includes(prime)) {
      merged.push(prime);
    }
  }
  merged.sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  return createPrimeBasis(merged);
}

// src/basis/factor.ts
function factorInteger(n2) {
  if (n2 <= 0n) {
    throw new InvariantViolationError(
      "Factorization input must be a strictly positive integer."
    );
  }
  if (n2 === 1n) {
    return {
      input: 1n,
      factors: []
    };
  }
  const factors = [];
  let remainder = n2;
  let exponentOfTwo = 0n;
  while (remainder % 2n === 0n) {
    exponentOfTwo += 1n;
    remainder /= 2n;
  }
  if (exponentOfTwo > 0n) {
    factors.push({ prime: 2n, exponent: exponentOfTwo });
  }
  for (let divisor = 3n; divisor * divisor <= remainder; divisor += 2n) {
    let exponent = 0n;
    while (remainder % divisor === 0n) {
      exponent += 1n;
      remainder /= divisor;
    }
    if (exponent > 0n) {
      factors.push({ prime: divisor, exponent });
    }
  }
  if (remainder > 1n) {
    factors.push({ prime: remainder, exponent: 1n });
  }
  return {
    input: n2,
    factors
  };
}

// src/ji/types.ts
function createMonzo(basis, exponents) {
  if (basis.primes.length !== exponents.length) {
    throw new InvariantViolationError(
      "Monzo exponent vector length must match basis length."
    );
  }
  return {
    basis: createPrimeBasis(basis.primes),
    exponents: [...exponents]
  };
}
function toSparseMonzo(monzo) {
  const sparse = [];
  for (let i = 0; i < monzo.exponents.length; i += 1) {
    const exponent = monzo.exponents[i];
    if (exponent === void 0) {
      throw new InvariantViolationError(
        "Monzo exponent vector contains an undefined entry."
      );
    }
    if (exponent !== 0n) {
      const prime = monzo.basis.primes[i];
      if (prime === void 0) {
        throw new InvariantViolationError("Monzo basis contains an undefined entry.");
      }
      sparse.push({
        prime,
        exponent
      });
    }
  }
  return sparse;
}
function fromSparseMonzo(basis, entries) {
  createPrimeBasis(basis.primes);
  const exponents = new Array(basis.primes.length).fill(0n);
  for (const entry2 of entries) {
    if (!hasPrimeInBasis(basis, entry2.prime)) {
      throw new InvariantViolationError(
        `Sparse monzo contains prime outside basis: ${entry2.prime.toString()}.`
      );
    }
    const index = indexOfPrimeInBasis(basis, entry2.prime);
    if (index < 0) {
      throw new InvariantViolationError("Sparse monzo basis lookup failed.");
    }
    if (exponents[index] !== 0n) {
      throw new InvariantViolationError(
        `Sparse monzo contains duplicate prime entry: ${entry2.prime.toString()}.`
      );
    }
    exponents[index] = entry2.exponent;
  }
  return createMonzo(basis, exponents);
}
function hashMonzo(monzo) {
  return stableHashMonzoShape(monzo.basis.primes, monzo.exponents);
}

// src/convert/exact/rational.ts
function factorExponentMap(n2) {
  const factorization = factorInteger(n2);
  const map = /* @__PURE__ */ new Map();
  for (const factor of factorization.factors) {
    map.set(factor.prime, factor.exponent);
  }
  return map;
}
function powBigInt2(base, exponent) {
  let result = 1n;
  for (let i = 0n; i < exponent; i += 1n) {
    result *= base;
  }
  return result;
}
function toMonzoInBasis(ratio, basis) {
  if (ratio.num <= 0n) {
    throw new InvariantViolationError(
      "Rational-to-monzo conversion requires a strictly positive ratio."
    );
  }
  const numeratorFactors = factorExponentMap(ratio.num);
  const denominatorFactors = factorExponentMap(ratio.den);
  const allPrimes = /* @__PURE__ */ new Set([
    ...numeratorFactors.keys(),
    ...denominatorFactors.keys()
  ]);
  for (const prime of allPrimes) {
    if (!basis.primes.includes(prime)) {
      throw new InvariantViolationError(
        `Prime ${prime.toString()} is outside the declared basis.`
      );
    }
  }
  const exponents = basis.primes.map((prime) => {
    const numExp = numeratorFactors.get(prime) ?? 0n;
    const denExp = denominatorFactors.get(prime) ?? 0n;
    return numExp - denExp;
  });
  return createMonzo(basis, exponents);
}
function toMonzoWithExtendedBasis(ratio, basis) {
  if (ratio.num <= 0n) {
    throw new InvariantViolationError(
      "Rational-to-monzo conversion requires a strictly positive ratio."
    );
  }
  const numeratorFactors = factorExponentMap(ratio.num);
  const denominatorFactors = factorExponentMap(ratio.den);
  const requiredPrimes = [
    ...numeratorFactors.keys(),
    ...denominatorFactors.keys()
  ];
  const extendedBasis = extendPrimeBasis(basis, requiredPrimes);
  return {
    basis: extendedBasis,
    monzo: toMonzoInBasis(ratio, extendedBasis)
  };
}
function toMonzoAutoBasis(ratio) {
  if (ratio.num <= 0n) {
    throw new InvariantViolationError(
      "Rational-to-monzo conversion requires a strictly positive ratio."
    );
  }
  const numeratorFactors = factorExponentMap(ratio.num);
  const denominatorFactors = factorExponentMap(ratio.den);
  const primeSet = /* @__PURE__ */ new Set([
    ...numeratorFactors.keys(),
    ...denominatorFactors.keys()
  ]);
  const primes = [...primeSet].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  const basis = createPrimeBasis(primes);
  return {
    basis,
    monzo: toMonzoInBasis(ratio, basis)
  };
}
function fromMonzoInBasis(monzo) {
  if (monzo.basis.primes.length !== monzo.exponents.length) {
    throw new InvariantViolationError(
      "Monzo exponent vector length must match basis length."
    );
  }
  let numerator = 1n;
  let denominator = 1n;
  for (let i = 0; i < monzo.exponents.length; i += 1) {
    const exponent = monzo.exponents[i];
    const prime = monzo.basis.primes[i];
    if (exponent === void 0 || prime === void 0) {
      throw new InvariantViolationError(
        "Monzo contains undefined basis or exponent entries."
      );
    }
    if (exponent > 0n) {
      numerator *= powBigInt2(prime, exponent);
    } else if (exponent < 0n) {
      denominator *= powBigInt2(prime, -exponent);
    }
  }
  return BigRational.from(numerator, denominator);
}

// src/convert/universal/cents.ts
function resolveRatioValue(input) {
  if (input instanceof BigRational) {
    return ratioToApproxNumber(input);
  }
  try {
    return ratioToApproxNumber(evaluateIntervalExprExactlyOrThrow(input));
  } catch (error) {
    if (!(error instanceof NonExactOperationError)) {
      throw error;
    }
    return evaluateIntervalExprApproximately(input);
  }
}
function evaluateToCents(input, options) {
  const ratioValue = resolveRatioValue(input);
  if (!Number.isFinite(ratioValue) || ratioValue <= 0) {
    throw new InvariantViolationError("Cents evaluation requires a finite positive ratio.");
  }
  const cents = 1200 * Math.log2(ratioValue);
  if (!Number.isFinite(cents)) {
    throw new InvariantViolationError("Cents evaluation produced a non-finite result.");
  }
  return {
    kind: "ApproxRatio",
    value: formatApproxNumber(cents, options),
    meta: {
      source: "cents",
      precision: options.precision,
      rounding: options.rounding,
      note: "evaluated cents output"
    }
  };
}

// src/convert/universal/decimalRatio.ts
function resolveApproxRatioValue(input) {
  if (input instanceof BigRational) {
    return ratioToApproxNumber(input);
  }
  try {
    return ratioToApproxNumber(evaluateIntervalExprExactlyOrThrow(input));
  } catch (error) {
    if (!(error instanceof NonExactOperationError)) {
      throw error;
    }
    return evaluateIntervalExprApproximately(input);
  }
}
function evaluateToDecimalRatio(input, options) {
  const ratioValue = resolveApproxRatioValue(input);
  if (!Number.isFinite(ratioValue) || ratioValue <= 0) {
    throw new InvariantViolationError(
      "Decimal-ratio evaluation requires a finite positive ratio value."
    );
  }
  return {
    kind: "ApproxRatio",
    value: formatApproxNumber(ratioValue, options),
    meta: {
      source: "decimalRatio",
      precision: options.precision,
      rounding: options.rounding,
      note: "evaluated decimal ratio output"
    }
  };
}

// src/notations/cents.ts
var CENTS_NUMERIC_PATTERN = /^[+-]?\d+(?:\.\d+)?$/;
function parseCents(input) {
  const trimmed = input.trim();
  if (!trimmed.endsWith("c")) {
    throw new Error("Invalid cents notation");
  }
  const numericPart = trimmed.slice(0, -1);
  if (!CENTS_NUMERIC_PATTERN.test(numericPart)) {
    throw new Error("Invalid cents notation");
  }
  const result = {
    kind: "ApproxRatio",
    value: numericPart,
    meta: {
      source: "cents",
      original: trimmed
    }
  };
  return result;
}

// src/notations/decimalRatio.ts
var DECIMAL_RATIO_PATTERN = /^[+-]?\d+(?:\.\d+)?$/;
function parseDecimalRatio(input) {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    throw new Error("Invalid decimal ratio notation");
  }
  if (!DECIMAL_RATIO_PATTERN.test(trimmed)) {
    throw new Error("Invalid decimal ratio notation");
  }
  const numericValue = Number(trimmed);
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    throw new InvariantViolationError("Decimal ratio must be > 0");
  }
  const result = {
    kind: "ApproxRatio",
    value: trimmed,
    meta: {
      source: "decimalRatio",
      original: trimmed
    }
  };
  return result;
}

// src/notations/ratio.ts
var INTEGER_PATTERN = /^[+-]?\d+$/;
var FRACTION_PATTERN = /^([+-]?\d+)\/([+-]?\d+)$/;
var parseSignedInteger = (value) => {
  const sign = value[0];
  const digits = sign === "+" || sign === "-" ? value.slice(1) : value;
  const magnitude = BigInt(digits);
  if (sign === "-") {
    return -magnitude;
  }
  return magnitude;
};
function parseFraction(input) {
  const trimmed = input.trim();
  if (INTEGER_PATTERN.test(trimmed)) {
    return BigRational.from(parseSignedInteger(trimmed));
  }
  const fractionMatch = trimmed.match(FRACTION_PATTERN);
  if (fractionMatch !== null) {
    const [, rawNum, rawDen] = fractionMatch;
    if (rawNum === void 0 || rawDen === void 0) {
      throw new NonExactOperationError(`Invalid rational fraction notation: "${input}"`);
    }
    const num = parseSignedInteger(rawNum);
    const den = parseSignedInteger(rawDen);
    return BigRational.from(num, den);
  }
  throw new NonExactOperationError(`Invalid rational fraction notation: "${input}"`);
}

// src/notations/parse.ts
function parseNotation(input, notation) {
  if (notation === "fraction") {
    return {
      notation,
      value: parseFraction(input)
    };
  }
  if (notation === "decimalRatio") {
    return {
      notation,
      value: parseDecimalRatio(input)
    };
  }
  return {
    notation,
    value: parseCents(input)
  };
}
function parseNotationAuto(input) {
  const trimmed = input.trim();
  if (trimmed.endsWith("c")) {
    return parseNotation(trimmed, "cents");
  }
  try {
    return parseNotation(trimmed, "fraction");
  } catch (error) {
    if (!(error instanceof NonExactOperationError)) {
      throw error;
    }
  }
  try {
    return parseNotation(trimmed, "decimalRatio");
  } catch (error) {
    if (error instanceof InvariantViolationError || error instanceof Error) {
      throw error;
    }
    throw new InvariantViolationError("Could not infer notation from input.");
  }
}

// src/convert/approx/rationalFit.ts
function absBigInt3(value) {
  return value < 0n ? -value : value;
}
function parseStrictPositiveDecimal(input) {
  const pattern = /^\d+(?:\.\d+)?$/;
  const trimmed = input.trim();
  if (!pattern.test(trimmed)) {
    throw new InvariantViolationError("Rational fit target must be a positive decimal string.");
  }
  if (trimmed.includes(".")) {
    const [rawWhole, rawFraction] = trimmed.split(".");
    if (rawWhole === void 0 || rawFraction === void 0) {
      throw new InvariantViolationError("Invalid decimal target for rational fit.");
    }
    const scale = 10n ** BigInt(rawFraction.length);
    const whole = BigInt(rawWhole);
    const fraction = BigInt(rawFraction);
    return BigRational.from(whole * scale + fraction, scale);
  }
  return BigRational.from(BigInt(trimmed), 1n);
}
function compareFractions(aNum, aDen, bNum, bDen) {
  const left = aNum * bDen;
  const right = bNum * aDen;
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}
function absDifference(target, numerator, denominator) {
  const left = target.num * denominator;
  const right = numerator * target.den;
  const diff = absBigInt3(left - right);
  const commonDenominator = target.den * denominator;
  return BigRational.from(diff, commonDenominator);
}
function toApproxError(value, format) {
  const numeric = Number(value.num) / Number(value.den);
  if (!Number.isFinite(numeric)) {
    throw new InvariantViolationError("Rational-fit error could not be represented numerically.");
  }
  return {
    kind: "ApproxRatio",
    value: formatApproxNumber(numeric, format),
    meta: {
      source: "other",
      precision: format.precision,
      rounding: format.rounding,
      note: "rational approximation error"
    }
  };
}
function fitRationalApproximation(target, constraints, format) {
  if (constraints.maxDenominator < 1n) {
    throw new InvariantViolationError("Rational-fit maxDenominator must be >= 1.");
  }
  if (constraints.maxNumerator !== void 0 && constraints.maxNumerator < 1n) {
    throw new InvariantViolationError("Rational-fit maxNumerator must be >= 1 when set.");
  }
  const targetRatio = parseStrictPositiveDecimal(target.value);
  if (targetRatio.num <= 0n) {
    throw new InvariantViolationError("Rational-fit target must be strictly positive.");
  }
  let bestNumerator = 0n;
  let bestDenominator = 1n;
  let bestError = null;
  for (let denominator = 1n; denominator <= constraints.maxDenominator; denominator += 1n) {
    const scaled = targetRatio.num * denominator;
    const floorNumerator = scaled / targetRatio.den;
    const candidates = [floorNumerator, floorNumerator + 1n];
    for (const numerator of candidates) {
      if (numerator < 1n) {
        continue;
      }
      if (constraints.maxNumerator !== void 0 && numerator > constraints.maxNumerator) {
        continue;
      }
      const error = absDifference(targetRatio, numerator, denominator);
      if (bestError === null) {
        bestNumerator = numerator;
        bestDenominator = denominator;
        bestError = error;
        continue;
      }
      const compareError = error.cmp(bestError);
      if (compareError < 0) {
        bestNumerator = numerator;
        bestDenominator = denominator;
        bestError = error;
        continue;
      }
      if (compareError === 0) {
        const compareDenominator = compareFractions(
          denominator,
          1n,
          bestDenominator,
          1n
        );
        if (compareDenominator < 0 || compareDenominator === 0 && numerator < bestNumerator) {
          bestNumerator = numerator;
          bestDenominator = denominator;
          bestError = error;
        }
      }
    }
  }
  if (bestError === null) {
    throw new InvariantViolationError(
      "Rational-fit constraints produced no candidate approximation."
    );
  }
  const candidate = BigRational.from(bestNumerator, bestDenominator);
  const relativeError = targetRatio.num === 0n ? BigRational.from(0n, 1n) : bestError.div(targetRatio);
  return {
    kind: "rationalFit",
    candidate,
    isExactMatch: bestError.num === 0n,
    absoluteError: toApproxError(bestError, format),
    relativeError: toApproxError(relativeError, format)
  };
}

// src/convert/universal/notation.ts
function parseStrictDecimal(value, label) {
  const pattern = /^[+-]?\d+(?:\.\d+)?$/;
  if (!pattern.test(value)) {
    throw new InvariantViolationError(`${label} must be a plain decimal string.`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new InvariantViolationError(`${label} must be finite.`);
  }
  return parsed;
}
function withOptionalOriginal(meta, original) {
  if (original === void 0) {
    return meta;
  }
  return {
    ...meta,
    original
  };
}
function toDecimalRatioApprox(input, format) {
  const parsed = parseNotation(input.value, input.notation);
  if (parsed.notation === "fraction") {
    return evaluateToDecimalRatio(parsed.value, format);
  }
  if (parsed.notation === "decimalRatio") {
    const numeric = parseStrictDecimal(parsed.value.value, "Decimal-ratio value");
    return {
      kind: "ApproxRatio",
      value: formatApproxNumber(numeric, format),
      meta: withOptionalOriginal(
        {
          source: "decimalRatio",
          precision: format.precision,
          rounding: format.rounding,
          note: "formatted decimal-ratio output"
        },
        parsed.value.meta.original
      )
    };
  }
  const centsValue = parseStrictDecimal(parsed.value.value, "Cents value");
  const ratio = Math.pow(2, centsValue / 1200);
  if (!Number.isFinite(ratio) || ratio <= 0) {
    throw new InvariantViolationError("Cents conversion produced an invalid decimal ratio.");
  }
  return {
    kind: "ApproxRatio",
    value: formatApproxNumber(ratio, format),
    meta: withOptionalOriginal(
      {
        source: "decimalRatio",
        precision: format.precision,
        rounding: format.rounding,
        note: "converted from cents"
      },
      parsed.value.meta.original
    )
  };
}
function toCentsApprox(input, format) {
  const parsed = parseNotation(input.value, input.notation);
  if (parsed.notation === "fraction") {
    return evaluateToCents(parsed.value, format);
  }
  if (parsed.notation === "cents") {
    const numeric = parseStrictDecimal(parsed.value.value, "Cents value");
    return {
      kind: "ApproxRatio",
      value: formatApproxNumber(numeric, format),
      meta: withOptionalOriginal(
        {
          source: "cents",
          precision: format.precision,
          rounding: format.rounding,
          note: "formatted cents output"
        },
        parsed.value.meta.original
      )
    };
  }
  const ratio = parseStrictDecimal(parsed.value.value, "Decimal-ratio value");
  if (ratio <= 0) {
    throw new InvariantViolationError("Cents conversion requires a strictly positive ratio.");
  }
  const cents = 1200 * Math.log2(ratio);
  if (!Number.isFinite(cents)) {
    throw new InvariantViolationError("Decimal-ratio conversion produced invalid cents.");
  }
  return {
    kind: "ApproxRatio",
    value: formatApproxNumber(cents, format),
    meta: withOptionalOriginal(
      {
        source: "cents",
        precision: format.precision,
        rounding: format.rounding,
        note: "converted from decimal ratio"
      },
      parsed.value.meta.original
    )
  };
}
function convertIntervalNotation(input, target, options) {
  if (target === "fraction") {
    const parsed = parseNotation(input.value, input.notation);
    if (parsed.notation === "fraction") {
      return {
        from: input.notation,
        to: target,
        value: parsed.value.toFractionString(),
        exactness: "exact",
        exactRatio: parsed.value
      };
    }
    if (options.rationalFit === void 0) {
      throw new InvariantViolationError(
        "Converting decimal or cents notation to fraction requires explicit rational-fit constraints."
      );
    }
    const decimalTarget = toDecimalRatioApprox(input, options.format);
    const fit = fitRationalApproximation(decimalTarget, options.rationalFit, options.format);
    return {
      from: input.notation,
      to: target,
      value: fit.candidate.toFractionString(),
      exactness: fit.isExactMatch ? "exact" : "approx",
      exactRatio: fit.candidate,
      approxValue: decimalTarget,
      note: fit.isExactMatch ? "exact match under rational-fit constraints" : "approximation under rational-fit constraints"
    };
  }
  if (target === "decimalRatio") {
    const approx2 = toDecimalRatioApprox(input, options.format);
    return {
      from: input.notation,
      to: target,
      value: approx2.value,
      exactness: "approx",
      approxValue: approx2
    };
  }
  const approx = toCentsApprox(input, options.format);
  const includeSuffix = options.centsSuffix ?? true;
  return {
    from: input.notation,
    to: target,
    value: includeSuffix ? `${approx.value}c` : approx.value,
    exactness: "approx",
    approxValue: approx
  };
}

// src/convert/approx/edFit.ts
function parseStrictDecimal2(value) {
  const pattern = /^[+-]?\d+(?:\.\d+)?$/;
  if (!pattern.test(value)) {
    throw new InvariantViolationError("ApproxRatio value must be a plain decimal string.");
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new InvariantViolationError("ApproxRatio value must be finite.");
  }
  return parsed;
}
function resolveTargetRatio(target) {
  if (target instanceof BigRational) {
    return ratioToApproxNumber(target);
  }
  if ("kind" in target && target.kind === "ApproxRatio") {
    const raw = parseStrictDecimal2(target.value);
    if (target.meta.source === "cents") {
      const ratioFromCents = Math.pow(2, raw / 1200);
      if (!Number.isFinite(ratioFromCents) || ratioFromCents <= 0) {
        throw new InvariantViolationError("Cents-derived ratio is invalid for ED fit.");
      }
      return ratioFromCents;
    }
    if (raw <= 0) {
      throw new InvariantViolationError("ED fit requires a strictly positive ratio target.");
    }
    return raw;
  }
  try {
    return ratioToApproxNumber(evaluateIntervalExprExactlyOrThrow(target));
  } catch (error) {
    if (!(error instanceof NonExactOperationError)) {
      throw error;
    }
    return evaluateIntervalExprApproximately(target);
  }
}
function candidateErrorCents(targetRatio, period, divisions, steps) {
  const exponent = Number(steps) / divisions;
  const fittedRatio = Math.pow(period, exponent);
  const centsError = 1200 * Math.log2(fittedRatio / targetRatio);
  return { fittedRatio, centsError };
}
function fitNearestEdStep(target, options) {
  if (options.divisions < 1n) {
    throw new InvariantViolationError("ED fit requires divisions >= 1.");
  }
  if (options.period.num <= 0n || options.period.num === options.period.den) {
    throw new InvariantViolationError(
      "ED fit requires a strictly positive non-unison period."
    );
  }
  const targetRatio = resolveTargetRatio(target);
  if (!Number.isFinite(targetRatio) || targetRatio <= 0) {
    throw new InvariantViolationError("ED fit target ratio must be finite and positive.");
  }
  const period = ratioToApproxNumber(options.period);
  const divisions = Number(options.divisions);
  const estimate = divisions * (Math.log(targetRatio) / Math.log(period));
  const lower = BigInt(Math.floor(estimate));
  const upper = BigInt(Math.ceil(estimate));
  const lowerCandidate = candidateErrorCents(targetRatio, period, divisions, lower);
  const upperCandidate = candidateErrorCents(targetRatio, period, divisions, upper);
  const useLower = Math.abs(lowerCandidate.centsError) < Math.abs(upperCandidate.centsError) || Math.abs(lowerCandidate.centsError) === Math.abs(upperCandidate.centsError) && lower <= upper;
  const bestSteps = useLower ? lower : upper;
  const best = useLower ? lowerCandidate : upperCandidate;
  return {
    kind: "edFit",
    steps: bestSteps,
    fittedEdStep: makeEdStepExpr(bestSteps, options.divisions, options.period),
    fittedRatio: {
      kind: "ApproxRatio",
      value: formatApproxNumber(best.fittedRatio, options.format),
      meta: {
        source: "decimalRatio",
        precision: options.format.precision,
        rounding: options.format.rounding,
        note: "nearest ED-step fitted decimal ratio"
      }
    },
    centsError: {
      kind: "ApproxRatio",
      value: formatApproxNumber(best.centsError, options.format),
      meta: {
        source: "cents",
        precision: options.format.precision,
        rounding: options.format.rounding,
        note: "signed cents error of ED-step fit"
      }
    }
  };
}

// src/convert/approx/compare.ts
function parseStrictDecimal3(value, label) {
  const pattern = /^[+-]?\d+(?:\.\d+)?$/;
  if (!pattern.test(value)) {
    throw new InvariantViolationError(`${label} must be a plain decimal string.`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new InvariantViolationError(`${label} must be finite.`);
  }
  return parsed;
}
function compareApproxRatios(left, right, options) {
  if (left.meta.source !== right.meta.source) {
    throw new InvariantViolationError(
      "Approximate comparison requires matching source units (for example cents vs cents)."
    );
  }
  const leftValue = parseStrictDecimal3(left.value, "Left ApproxRatio value");
  const rightValue = parseStrictDecimal3(right.value, "Right ApproxRatio value");
  const tolerance = parseStrictDecimal3(
    options.tolerance.value,
    "Approximate comparison tolerance"
  );
  if (tolerance < 0) {
    throw new InvariantViolationError("Tolerance must be >= 0.");
  }
  const absoluteDifference = Math.abs(leftValue - rightValue);
  if (options.tolerance.kind === "abs") {
    return {
      withinTolerance: absoluteDifference <= tolerance,
      absoluteDifference: absoluteDifference.toString()
    };
  }
  const reference = Math.max(Math.abs(leftValue), Math.abs(rightValue));
  const threshold = reference === 0 ? tolerance : reference * tolerance;
  return {
    withinTolerance: absoluteDifference <= threshold,
    absoluteDifference: absoluteDifference.toString()
  };
}

// src/notations/format.ts
function formatNotation(input, target, options) {
  return convertIntervalNotation(input, target, options).value;
}
function formatNotationDetailed(input, target, options) {
  return convertIntervalNotation(input, target, options);
}

// src/temperament/linalg.ts
function floorDiv(a, b) {
  const q2 = a / b;
  return a % b !== 0n && a < 0n !== b < 0n ? q2 - 1n : q2;
}
function absBig(value) {
  return value < 0n ? -value : value;
}
function at(matrix, row, col) {
  const value = matrix[row]?.[col];
  if (value === void 0) {
    throw new InvariantViolationError("Matrix access out of range.");
  }
  return value;
}
function assertRectangular(matrix, columnCount) {
  const width = columnCount ?? matrix[0]?.length ?? 0;
  if (matrix.length > 64 || width > 96 || matrix.some((row) => row.some((x) => typeof x !== "bigint" || x.toString(2).length > 513)))
    throw new InvariantViolationError("Matrix size limit.");
  for (const row of matrix) {
    if (row.length !== width) {
      throw new InvariantViolationError("Matrix rows must all have the same length.");
    }
  }
  return width;
}
function subtractMultiple(target, source, factor) {
  if (factor === 0n) {
    return;
  }
  for (let i = 0; i < target.length; i += 1) {
    target[i] = (target[i] ?? 0n) - factor * (source[i] ?? 0n);
    if (absBig(target[i]).toString(2).length > 512)
      throw new InvariantViolationError("HNF intermediate limit.");
  }
}
function hermiteNormalForm(matrix) {
  const width = assertRectangular(matrix);
  const rows = matrix.map((row) => [...row]);
  let pivotRow = 0;
  for (let col = 0; col < width && pivotRow < rows.length; col += 1) {
    for (; ; ) {
      let best = -1;
      for (let i = pivotRow; i < rows.length; i += 1) {
        const value = at(rows, i, col);
        if (value !== 0n && (best < 0 || absBig(value) < absBig(at(rows, best, col)))) {
          best = i;
        }
      }
      if (best < 0) {
        break;
      }
      const swap = rows[pivotRow];
      rows[pivotRow] = rows[best];
      rows[best] = swap;
      const pivot2 = at(rows, pivotRow, col);
      let clear = true;
      for (let i = pivotRow + 1; i < rows.length; i += 1) {
        subtractMultiple(rows[i], rows[pivotRow], at(rows, i, col) / pivot2);
        if (at(rows, i, col) !== 0n) {
          clear = false;
        }
      }
      if (clear) {
        break;
      }
    }
    if (pivotRow >= rows.length || at(rows, pivotRow, col) === 0n) {
      continue;
    }
    if (at(rows, pivotRow, col) < 0n) {
      rows[pivotRow] = rows[pivotRow].map((value) => -value);
    }
    const pivot = at(rows, pivotRow, col);
    for (let i = 0; i < pivotRow; i += 1) {
      subtractMultiple(rows[i], rows[pivotRow], floorDiv(at(rows, i, col), pivot));
    }
    pivotRow += 1;
  }
  return rows.filter((row) => row.some((value) => value !== 0n));
}
function matrixRank(matrix) {
  return hermiteNormalForm(matrix).length;
}
function integerNullspace(matrix, columnCount) {
  if (!Number.isInteger(columnCount) || columnCount < 1 || columnCount > 32) {
    throw new InvariantViolationError("Nullspace column count must be a positive integer.");
  }
  assertRectangular(matrix, columnCount);
  const height = matrix.length;
  const augmented = [];
  for (let j = 0; j < columnCount; j += 1) {
    const left = matrix.map((row) => row[j] ?? 0n);
    const right = Array.from({ length: columnCount }, (_, k) => k === j ? 1n : 0n);
    augmented.push([...left, ...right]);
  }
  const reduced = hermiteNormalForm(augmented);
  const kernel = reduced.filter((row) => row.slice(0, height).every((value) => value === 0n)).map((row) => row.slice(height));
  return hermiteNormalForm(kernel);
}
function dotInteger(a, b) {
  if (a.length !== b.length) {
    throw new InvariantViolationError("Vectors must have the same length.");
  }
  return a.reduce((sum, value, i) => sum + value * (b[i] ?? 0n), 0n);
}

// src/temperament/mapping.ts
var TEMPERAMENT_LIMITS = Object.freeze({ dimension: 16, ambientPrimes: 32, inputBits: 128, intermediateBits: 512, work: 2e5, members: 512 });
function rtFail(message) {
  throw new InvariantViolationError("Temperament: " + message);
}
function rtInt(x, bits = TEMPERAMENT_LIMITS.inputBits) {
  if (typeof x !== "bigint" || (x < 0n ? -x : x).toString(2).length > bits) rtFail("integer size limit exceeded or invalid integer.");
  return x;
}
function rtTick(b, cost = 1) {
  chargeSymbolicDocumentWork("latticeWork", cost);
  b.work += cost;
  if (b.work > TEMPERAMENT_LIMITS.work) rtFail("integer lattice work limit exceeded.");
}
function rtIntermediate(x, b) {
  rtTick(b);
  return rtInt(x, TEMPERAMENT_LIMITS.intermediateBits);
}
function rtIdentity(n2) {
  return Array.from({ length: n2 }, (_, i) => Array.from({ length: n2 }, (_2, j) => i === j ? 1n : 0n));
}
function rtFreezeMatrix(m) {
  return Object.freeze(m.map((row) => Object.freeze([...row])));
}
function rtVector(v, n2) {
  if (!Array.isArray(v) || v.length !== n2) rtFail("coordinate dimension mismatch.");
  return Object.freeze(Array.from(v, (x) => rtInt(x)));
}
function rtMultiply(m, v, b) {
  return m.map((row) => row.reduce((sum, x, i) => rtIntermediate(sum + rtIntermediate(x * v[i], b), b), 0n));
}
function rtDiagonalize(input, n2, b) {
  const a = input.map((row) => [...row]), m = a.length, u = rtIdentity(m), v = rtIdentity(n2), vi = rtIdentity(n2);
  const swapRows = (x, y) => {
    if (x === y) return;
    rtTick(b, n2 + m);
    for (const z of [a, u]) {
      const tmp = z[x];
      z[x] = z[y];
      z[y] = tmp;
    }
  };
  const swapCols = (x, y) => {
    if (x === y) return;
    rtTick(b, m + 2 * n2);
    for (const z of [a, v]) for (const row of z) {
      const tmp2 = row[x];
      row[x] = row[y];
      row[y] = tmp2;
    }
    const tmp = vi[x];
    vi[x] = vi[y];
    vi[y] = tmp;
  };
  const rowAdd = (x, y, q2) => {
    for (const z of [a, u]) for (let j = 0; j < z[x].length; j++) z[x][j] = rtIntermediate(z[x][j] + rtIntermediate(q2 * z[y][j], b), b);
  };
  const colAdd = (x, y, q2) => {
    for (const z of [a, v]) for (const row of z) row[x] = rtIntermediate(row[x] + rtIntermediate(q2 * row[y], b), b);
    for (let j = 0; j < n2; j++) vi[y][j] = rtIntermediate(vi[y][j] - rtIntermediate(q2 * vi[x][j], b), b);
  };
  let k = 0;
  for (; k < Math.min(m, n2); k++) {
    let pivotRow = -1, pivotCol = -1;
    for (let i = k; i < m && pivotRow < 0; i++) for (let j = k; j < n2; j++) {
      rtTick(b);
      if (a[i][j] !== 0n) {
        pivotRow = i;
        pivotCol = j;
        break;
      }
    }
    if (pivotRow < 0) break;
    swapRows(k, pivotRow);
    swapCols(k, pivotCol);
    while (true) {
      rtTick(b);
      let restart = false;
      for (let i = k + 1; i < m; i++) if (a[i][k] !== 0n) {
        rowAdd(i, k, -(a[i][k] / a[k][k]));
        if (a[i][k] !== 0n) {
          swapRows(i, k);
          restart = true;
          break;
        }
      }
      if (restart) continue;
      for (let j = k + 1; j < n2; j++) if (a[k][j] !== 0n) {
        colAdd(j, k, -(a[k][j] / a[k][k]));
        if (a[k][j] !== 0n) {
          swapCols(j, k);
          restart = true;
          break;
        }
      }
      if (!restart) break;
    }
    if (a[k][k] < 0n) {
      for (const z of [a, u]) for (let j = 0; j < z[k].length; j++) z[k][j] = rtIntermediate(-z[k][j], b);
    }
  }
  return { diagonal: a, left: u, right: v, rightInverse: vi, rank: k };
}
function rtSolve(d, target, b) {
  const y = rtMultiply(d.left, target, b), z = Array(d.right.length).fill(0n);
  for (let i = 0; i < y.length; i++) {
    if (i >= d.rank) {
      if (y[i] !== 0n) return null;
    } else {
      const p = d.diagonal[i][i];
      if (y[i] % p !== 0n) return null;
      z[i] = y[i] / p;
    }
  }
  return Object.freeze(rtMultiply(d.right, z, b).map((x) => rtInt(x)));
}
function rtIndex(d, b) {
  let result = 1n;
  for (let i = 0; i < d.rank; i++) result = rtIntermediate(result * d.diagonal[i][i], b);
  return result;
}
var rtSubgroups = /* @__PURE__ */ new WeakMap();
var rtMappings = /* @__PURE__ */ new WeakMap();
var rtTunings = /* @__PURE__ */ new WeakSet();
function rtSubgroupData(s) {
  const d = rtSubgroups.get(s);
  if (!d) rtFail("expected validated subgroup.");
  return d;
}
function rtMappingData(m) {
  const d = rtMappings.get(m);
  if (!d) rtFail("expected validated mapping.");
  return d;
}
function rtMonzo(value, primes) {
  intervalValueKey(value);
  const out = Array(primes.length).fill(0n);
  for (const t of value.terms) {
    if (t.exponent.den !== 1n) return null;
    const i = primes.indexOf(t.prime);
    if (i < 0) return null;
    out[i] = rtInt(t.exponent.num);
  }
  return out;
}
function createTemperamentSubgroup(basis) {
  if (!Array.isArray(basis) || !basis.length || basis.length > TEMPERAMENT_LIMITS.dimension) rtFail("subgroup dimension limit or empty basis.");
  const values = Array.from(basis, (v) => {
    intervalValueKey(v);
    if (v.terms.some((t) => t.exponent.den !== 1n)) rtFail("subgroup basis must be rational JI intervals.");
    return v;
  });
  const primes = Array.from(new Set(values.flatMap((v) => v.terms.map((t) => t.prime)))).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  if (primes.length > TEMPERAMENT_LIMITS.ambientPrimes) rtFail("ambient prime dimension limit exceeded.");
  const cols = values.map((v) => rtMonzo(v, primes)), embedding = primes.map((_, i) => cols.map((c) => c[i]));
  const d = rtDiagonalize(embedding, values.length, { work: 0 });
  if (d.rank !== values.length) rtFail("subgroup basis is multiplicatively dependent.");
  const s = Object.freeze({ basis: Object.freeze(values), primes: Object.freeze(primes), embedding: rtFreezeMatrix(embedding), dimension: values.length });
  rtSubgroups.set(s, d);
  return s;
}
function createPrimeTemperamentSubgroup(primes) {
  if (!Array.isArray(primes) || !primes.length || primes.length > TEMPERAMENT_LIMITS.dimension) rtFail("prime basis dimension limit.");
  let previous = 1n;
  const keys = Array.from(primes, (p) => {
    rtInt(p);
    if (p <= previous) rtFail("prime basis must be strictly ascending.");
    previous = p;
    return p + ":1/1";
  });
  return createTemperamentSubgroup(parseIntervalValueKeys(keys));
}
function subgroupCoordinates(s, value) {
  const d = rtSubgroupData(s), v = rtMonzo(value, s.primes);
  return v === null ? null : rtSolve(d, v, { work: 0 });
}
function rtCompose(basis, coordinates) {
  let out = normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
  for (let i = 0; i < basis.length; i++) out = composeIntervalValues(out, powerIntervalValue(basis[i], BigRational.from(coordinates[i])));
  return out;
}
function intervalFromSubgroupCoordinates(s, coordinates) {
  rtSubgroupData(s);
  return rtCompose(s.basis, rtVector(coordinates, s.dimension));
}
function createRegularTemperamentMapping(subgroup2, matrix) {
  rtSubgroupData(subgroup2);
  if (!Array.isArray(matrix) || !matrix.length || matrix.length > subgroup2.dimension) rtFail("mapping row count outside subgroup dimension.");
  const rows = Array.from(matrix, (row) => rtVector(row, subgroup2.dimension));
  const budget = { work: 0 }, d = rtDiagonalize(rows, subgroup2.dimension, budget);
  if (d.rank !== rows.length) rtFail("mapping must have full row rank.");
  const imageIndex = rtIndex(d, budget);
  const result = Object.freeze({ subgroup: subgroup2, matrix: Object.freeze(rows), rank: d.rank, nullity: subgroup2.dimension - d.rank, imageIndex, primitive: imageIndex === 1n });
  rtMappings.set(result, d);
  return result;
}
function mapSubgroupCoordinates(mapping, coordinates) {
  rtMappingData(mapping);
  return Object.freeze(rtMultiply(mapping.matrix, rtVector(coordinates, mapping.subgroup.dimension), { work: 0 }).map((x) => rtInt(x)));
}
function mapTemperamentInterval(mapping, source) {
  rtMappingData(mapping);
  const coordinates = subgroupCoordinates(mapping.subgroup, source);
  if (coordinates === null) rtFail("interval outside integer JI subgroup.");
  return Object.freeze({ mapping, source, subgroupCoordinates: coordinates, generatorCoordinates: mapSubgroupCoordinates(mapping, coordinates) });
}
function temperamentKernelBasis(mapping) {
  const d = rtMappingData(mapping);
  return rtFreezeMatrix(Array.from({ length: mapping.nullity }, (_, i) => d.right.map((row) => rtInt(row[i + mapping.rank]))));
}
function isTemperedComma(mapping, interval) {
  return mapTemperamentInterval(mapping, interval).generatorCoordinates.every((x) => x === 0n);
}
function validateTemperamentKernelBasis(mapping, commas) {
  const d = rtMappingData(mapping);
  if (!Array.isArray(commas) || commas.length > mapping.nullity) rtFail("comma basis count exceeds nullity.");
  const b = { work: 0 };
  const cols = Array.from(commas, (row) => {
    const v = rtVector(row, mapping.subgroup.dimension), z = rtMultiply(d.rightInverse, v, b);
    if (z.slice(0, mapping.rank).some((x) => x !== 0n)) rtFail("comma is not in mapping kernel.");
    return z.slice(mapping.rank);
  });
  const k = rtDiagonalize(Array.from({ length: mapping.nullity }, (_, i) => cols.map((c) => c[i])), cols.length, b);
  if (k.rank !== cols.length) rtFail("comma list is linearly dependent.");
  const index = k.rank === mapping.nullity ? rtIndex(k, b) : null;
  return Object.freeze({ complete: index === 1n, rank: k.rank, index });
}
function createTemperamentGeneratorTuning(mapping, generators) {
  rtMappingData(mapping);
  if (!Array.isArray(generators) || generators.length !== mapping.rank) rtFail("generator count must equal mapping rank.");
  let terms = 0;
  const g = Array.from(generators, (v) => {
    intervalValueKey(v);
    if ((terms += v.terms.length) > 4096) rtFail("aggregate generator term limit exceeded.");
    return v;
  });
  const t = Object.freeze({ mapping, generators: Object.freeze(g) });
  rtTunings.add(t);
  return t;
}
function realizeTemperamentCoordinates(tuning, coordinates) {
  if (!rtTunings.has(tuning)) rtFail("expected validated generator tuning.");
  return rtCompose(tuning.generators, rtVector(coordinates, tuning.mapping.rank));
}
function realizeTemperamentInterval(tuning, source) {
  if (!rtTunings.has(tuning)) rtFail("expected validated generator tuning.");
  const mapped = mapTemperamentInterval(tuning.mapping, source);
  return Object.freeze({ ...mapped, tuning, interval: realizeTemperamentCoordinates(tuning, mapped.generatorCoordinates) });
}
function commaLatticeInfo(subgroup2, rows) {
  rtSubgroupData(subgroup2);
  if (rows.length > 64) rtFail("comma list limit exceeded.");
  const budget = { work: 0 }, d = rtDiagonalize(Array.from(rows, (row) => rtVector(row, subgroup2.dimension)), subgroup2.dimension, budget);
  const index = rtIndex(d, budget);
  return Object.freeze({ rank: d.rank, index, saturated: index === 1n });
}
function changeGeneratorBasis(t, transform) {
  if (!rtTunings.has(t) || transform.length !== t.mapping.rank) rtFail("invalid generator basis.");
  const n2 = t.mapping.rank, b = { work: 0 }, rows = Array.from(transform, (r) => rtVector(r, n2));
  const d = rtDiagonalize(rows, n2, b);
  if (d.rank !== n2 || rtIndex(d, b) !== 1n) rtFail("generator basis must be unimodular.");
  const matrix = rows.map((r) => t.mapping.matrix[0].map((_, i) => rtMultiply([r], t.mapping.matrix.map((row) => row[i]), b)[0]));
  const generators = rtIdentity(n2).map((col) => rtCompose(t.generators, rtSolve(d, col, b)));
  return createTemperamentGeneratorTuning(createRegularTemperamentMapping(t.mapping.subgroup, matrix), generators);
}

// src/temperament/catalog.ts
var n = (values) => values.map((value) => BigInt(value));
function entry(key, name, basis, rows, commas, source) {
  return { key, name, basis: n(basis), mapping: rows.map(n), commas: [...commas], source, core: CORE_KEYS.has(key) };
}
var CORE_KEYS = /* @__PURE__ */ new Set(["magic", "magic7", "mavila", "meantone", "miracle7", "orwell", "pajara7", "porcupine", "porcupine7", "septimal", "superpyth"]);
var TEMPERAMENT_CATALOG = [
  entry("meantone", "Meantone", [2, 3, 5], [[1, 1, 0], [0, 1, 4]], ["81/80"], "https://en.xen.wiki/w/Meantone_family#Meantone"),
  entry("dreamtone", "Dreamtone", [2, 3, 5, 11, 13], [[1, 1, 0, 4, 10], [0, 1, 4, -1, -11]], ["33/32", "55/54", "975/968"], "https://en.xen.wiki/w/Meantone_family#Dreamtone"),
  entry("septimal", "Septimal meantone", [2, 3, 5, 7], [[1, 1, 0, -3], [0, 1, 4, 10]], ["81/80", "126/125"], "https://en.xen.wiki/w/Meantone_family#Septimal_meantone"),
  entry("porcupine", "Porcupine (5-limit)", [2, 3, 5], [[1, 2, 3], [0, -3, -5]], ["250/243"], "https://en.xen.wiki/w/22edo#Porcupine_temperament"),
  entry("magic", "Magic (5-limit)", [2, 3, 5], [[1, 0, 2], [0, 5, 1]], ["3125/3072"], "https://en.xen.wiki/w/5-limit#Magic"),
  entry("hanson", "Hanson (5-limit)", [2, 3, 5], [[1, 0, 1], [0, 6, 5]], ["15625/15552"], "https://en.xen.wiki/w/5-limit#Kleismic"),
  entry("porcupine11", "Porcupine (11-limit)", [2, 3, 5, 7, 11], [[1, 2, 3, 2, 4], [0, -3, -5, 6, -4]], ["55/54", "64/63", "100/99"], "https://en.xen.wiki/w/Porcupine_family#11-limit"),
  entry("porcupine7", "Porcupine (7-limit)", [2, 3, 5, 7], [[1, 2, 3, 2], [0, -3, -5, 6]], ["64/63", "250/243"], "https://en.xen.wiki/w/Porcupine_family#Septimal_porcupine"),
  entry("porkypine", "Porkypine (2.3.5.11)", [2, 3, 5, 11], [[1, 2, 3, 4], [0, -3, -5, -4]], ["55/54", "100/99"], "https://en.xen.wiki/w/Porcupine_family#2.3.5.11_subgroup_(porkypine)"),
  entry("porcupinefowl", "Porcupinefowl (13-limit)", [2, 3, 5, 7, 11, 13], [[1, 2, 3, 2, 4, 4], [0, -3, -5, 6, -4, -2]], ["40/39", "55/54", "64/63", "66/65"], "https://en.xen.wiki/w/Porcupine_family#Porcupinefowl"),
  entry("porcupinefish", "Porcupinefish (13-limit)", [2, 3, 5, 7, 11, 13], [[1, 2, 3, 2, 4, 6], [0, -3, -5, 6, -4, -17]], ["55/54", "64/63", "91/90", "100/99"], "https://en.xen.wiki/w/Porcupine_family#Porcupinefish"),
  entry("magic7", "Magic (7-limit)", [2, 3, 5, 7], [[1, 0, 2, -1], [0, 5, 1, 12]], ["225/224", "245/243"], "https://en.xen.wiki/w/Magic_family#Septimal_magic"),
  entry("magic11", "Magic (11-limit)", [2, 3, 5, 7, 11], [[1, 0, 2, -1, 6], [0, 5, 1, 12, -8]], ["100/99", "225/224", "245/243"], "https://en.xen.wiki/w/Magic_family#11-limit"),
  entry("miracle7", "Miracle (7-limit)", [2, 3, 5, 7], [[1, 1, 3, 3], [0, 6, -7, -2]], ["225/224", "1029/1024"], "https://en.xen.wiki/w/Miracle"),
  entry("miracle11", "Miracle (11-limit)", [2, 3, 5, 7, 11], [[1, 1, 3, 3, 2], [0, 6, -7, -2, 15]], ["225/224", "243/242", "385/384"], "https://en.xen.wiki/w/Miracle"),
  entry("pajara7", "Pajara (7-limit)", [2, 3, 5, 7], [[2, 3, 5, 6], [0, 1, -2, -2]], ["50/49", "64/63"], "https://en.xen.wiki/w/Pajara"),
  entry("pajara11", "Pajara (11-limit)", [2, 3, 5, 7, 11], [[2, 3, 5, 6, 8], [0, 1, -2, -2, -6]], ["50/49", "64/63", "99/98"], "https://en.xen.wiki/w/Pajara"),
  entry("diaschismic", "Diaschismic (5-limit)", [2, 3, 5], [[2, 3, 5], [0, 1, -2]], ["2048/2025"], "https://en.xen.wiki/w/Diaschismic_family#Diaschismic"),
  entry("schismic", "Schismic (5-limit)", [2, 3, 5], [[1, 1, 7], [0, 1, -8]], ["32805/32768"], "https://en.xen.wiki/w/5-limit#Schismic"),
  entry("garibaldi", "Garibaldi (7-limit)", [2, 3, 5, 7], [[1, 1, 7, 11], [0, 1, -8, -14]], ["32805/32768", "225/224"], "https://en.xen.wiki/w/5-limit#Schismic"),
  entry("meanpop", "Meanpop (11-limit)", [2, 3, 5, 7, 11], [[1, 1, 0, -3, 11], [0, 1, 4, 10, -13]], ["81/80", "126/125", "385/384"], "https://en.xen.wiki/w/Meantone_family#Meanpop"),
  entry("huygens", "Huygens (11-limit)", [2, 3, 5, 7, 11], [[1, 1, 0, -3, -7], [0, 1, 4, 10, 18]], ["81/80", "99/98", "126/125"], "https://en.xen.wiki/w/Meantone_family#Huygens"),
  entry("mohajira", "Mohajira (11-limit)", [2, 3, 5, 7, 11], [[1, 1, 0, 6, 2], [0, 2, 8, -11, 5]], ["81/80", "121/120", "176/175"], "https://en.xen.wiki/w/Mohajira"),
  entry("rastmic", "Rastmic (2.3.11)", [2, 3, 11], [[1, 1, 2], [0, 2, 5]], ["243/242"], "https://en.xen.wiki/w/Rastmic_clan#Rastmic"),
  entry("mavila", "Mavila (5-limit)", [2, 3, 5], [[1, 1, 4], [0, 1, -3]], ["135/128"], "https://en.xen.wiki/w/Mavila"),
  entry("superpyth", "Superpyth (7-limit)", [2, 3, 5, 7], [[1, 1, -3, 4], [0, 1, 9, -2]], ["64/63", "245/243"], "https://en.xen.wiki/w/Superpyth"),
  entry("archy", "Archy (2.3.7)", [2, 3, 7], [[1, 1, 4], [0, 1, -2]], ["64/63"], "https://en.xen.wiki/w/Archytas_clan#Archy"),
  entry("augmented", "Augmented (5-limit)", [2, 3, 5], [[3, 4, 7], [0, 1, 0]], ["128/125"], "https://en.xen.wiki/w/Augmented_family#Augmented"),
  entry("augene", "Augene (7-limit)", [2, 3, 5, 7], [[3, 4, 7, 10], [0, 1, 0, -2]], ["64/63", "126/125"], "https://en.xen.wiki/w/Augene"),
  entry("diminished", "Diminished (5-limit)", [2, 3, 5], [[4, 6, 9], [0, 1, 1]], ["648/625"], "https://en.xen.wiki/w/Diminished_family"),
  entry("diminished7", "Diminished (7-limit)", [2, 3, 5, 7], [[4, 6, 9, 11], [0, 1, 1, 1]], ["36/35", "50/49"], "https://en.xen.wiki/w/Diminished_family#Septimal_diminished"),
  entry("blackwood", "Blackwood (5-limit)", [2, 3, 5], [[5, 8, 11], [0, 0, 1]], ["256/243"], "https://en.xen.wiki/w/Blackwood"),
  entry("injera", "Injera (7-limit)", [2, 3, 5, 7], [[2, 3, 4, 5], [0, 1, 4, 4]], ["50/49", "81/80"], "https://en.xen.wiki/w/Injera"),
  entry("hedgehog", "Hedgehog (7-limit)", [2, 3, 5, 7], [[2, 1, 1, 2], [0, 3, 5, 5]], ["50/49", "245/243"], "https://en.xen.wiki/w/Hedgehog"),
  entry("catakleismic", "Catakleismic (7-limit)", [2, 3, 5, 7], [[1, 0, 1, -3], [0, 6, 5, 22]], ["225/224", "4375/4374"], "https://en.xen.wiki/w/Kleismic_family#Catakleismic"),
  entry("orwell", "Orwell (7-limit)", [2, 3, 5, 7], [[1, 0, 3, 1], [0, 7, -3, 8]], ["225/224", "1728/1715"], "https://en.xen.wiki/w/Orwell"),
  entry("orwell11", "Orwell (11-limit)", [2, 3, 5, 7, 11], [[1, 0, 3, 1, 3], [0, 7, -3, 8, 2]], ["99/98", "121/120", "176/175"], "https://en.xen.wiki/w/Orwell"),
  entry("sensi", "Sensi (7-limit)", [2, 3, 5, 7], [[1, -1, -1, -2], [0, 7, 9, 13]], ["126/125", "245/243"], "https://en.xen.wiki/w/Sensipent_family#Sensi"),
  entry("negri", "Negri (7-limit)", [2, 3, 5, 7], [[1, 2, 2, 3], [0, -4, 3, -2]], ["49/48", "225/224"], "https://en.xen.wiki/w/Negri"),
  entry("semaphore", "Semaphore (2.3.7)", [2, 3, 7], [[1, 2, 3], [0, -2, -1]], ["49/48"], "https://en.xen.wiki/w/Semaphore"),
  entry("slendric", "Slendric (2.3.7)", [2, 3, 7], [[1, 1, 3], [0, 3, -1]], ["1029/1024"], "https://en.xen.wiki/w/Slendric"),
  entry("valentine", "Valentine (7-limit)", [2, 3, 5, 7], [[1, 1, 2, 3], [0, 9, 5, -3]], ["126/125", "1029/1024"], "https://en.xen.wiki/w/Valentine"),
  entry("myna", "Myna (7-limit)", [2, 3, 5, 7], [[1, -1, 0, 1], [0, 10, 9, 7]], ["126/125", "1728/1715"], "https://en.xen.wiki/w/Myna"),
  entry("wurschmidt", "W\xFCrschmidt (5-limit)", [2, 3, 5], [[1, -1, 2], [0, 8, 1]], ["393216/390625"], "https://en.xen.wiki/w/W\xFCrschmidt_family"),
  entry("hemiwurschmidt", "Hemiw\xFCrschmidt (7-limit)", [2, 3, 5, 7], [[1, -1, 2, 2], [0, 16, 2, 5]], ["2401/2400", "3136/3125"], "https://en.xen.wiki/w/W\xFCrschmidt_family#Hemiw\xFCrschmidt"),
  entry("ennealimmal", "Ennealimmal (7-limit)", [2, 3, 5, 7], [[9, 13, 19, 24], [0, 2, 3, 2]], ["2401/2400", "4375/4374"], "https://en.xen.wiki/w/Ennealimmal"),
  entry("compton", "Compton (7-limit)", [2, 3, 5, 7], [[12, 19, 27, 32], [0, 0, 1, 2]], ["225/224", "250047/250000"], "https://en.xen.wiki/w/Compton_family")
];
function findCatalogTemperament(key) {
  return TEMPERAMENT_CATALOG.find((temperament) => temperament.key === key);
}

// src/temperament/algebra.ts
var rational = (x) => normalizeIntervalValue(makeRationalExpr(x));
var one = rational(BigRational.from(1n));
var octave = BigRational.from(2n);
function check(ok, msg = "Incompatible ordered subgroup bases.") {
  if (!ok) throw new InvariantViolationError(msg);
}
function subgroup(b) {
  return "embedding" in b ? b : createPrimeTemperamentSubgroup(b.primes);
}
function same(a, b) {
  return a.dimension === b.dimension && a.basis.every((v, i) => intervalValueKey(v) === intervalValueKey(b.basis[i]));
}
function createMapping(b, rows) {
  return createRegularTemperamentMapping(subgroup(b), rows);
}
function catalogMapping(key) {
  const item = findCatalogTemperament(key);
  check(!!item, "Unknown temperament.");
  return createMapping({ primes: item.basis }, item.mapping);
}
function createVal(b, entries) {
  const mapping = createMapping(b, [entries]);
  return Object.freeze({ subgroup: mapping.subgroup, entries: mapping.matrix[0] });
}
function nearestEdIndex(x, n2, period) {
  check(
    typeof n2 === "bigint" && n2 > 0n && n2 <= 4096n && compareIntervalValues(period, one) > 0,
    "Invalid ED size or period."
  );
  const target = powerIntervalValue(x, BigRational.from(2n * n2));
  const above = (k) => compareIntervalValues(target, powerIntervalValue(period, BigRational.from(2n * k - 1n))) >= 0;
  let lo = -1n, hi = 1n;
  while (above(hi)) {
    lo = hi;
    hi *= 2n;
  }
  while (!above(lo)) {
    hi = lo;
    lo *= 2n;
  }
  while (hi - lo > 1n) {
    const mid = lo + (hi - lo) / 2n;
    if (above(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
function patentVal(n2, b, equave = octave) {
  const s = subgroup(b), period = equave instanceof BigRational ? rational(equave) : equave;
  return createVal(
    s,
    s.basis.map((x) => nearestEdIndex(x, n2, period))
  );
}
function valSteps(val, x) {
  const coords = subgroupCoordinates(val.subgroup, x);
  check(coords !== null, "Interval outside val subgroup.");
  return dotInteger(val.entries, coords);
}
function mapMonzo(m, x) {
  check(same(m.subgroup, subgroup(x.basis)));
  return mapSubgroupCoordinates(m, x.exponents);
}
function tempersOut(m, x) {
  return mapMonzo(m, x).every((y) => y === 0n);
}
function valTempersOut(v, x) {
  check(same(v.subgroup, subgroup(x.basis)));
  return dotInteger(v.entries, x.exponents) === 0n;
}
function commaBasis(m) {
  const basis = { primes: m.subgroup.primes };
  check(same(m.subgroup, subgroup(basis)), "Monzo output requires a prime basis.");
  return hermiteNormalForm(temperamentKernelBasis(m)).map((row) => ({
    basis,
    exponents: compareIntervalValues(intervalFromSubgroupCoordinates(m.subgroup, row), one) < 0 ? row.map((x) => -x) : row
  }));
}
function mappingFromCommas(b, commas) {
  const s = subgroup(b);
  check(commas.length <= 64, "Too many input commas.");
  const rows = commas.map((c) => {
    if ("terms" in c) {
      const x = subgroupCoordinates(s, c);
      check(x !== null, "Comma outside subgroup.");
      return x;
    }
    if ("exponents" in c) {
      check(same(s, subgroup(c.basis)));
      return c.exponents;
    }
    return c;
  });
  return createMapping(s, integerNullspace(rows, s.dimension));
}
function canonicalMapping(m) {
  return mappingFromCommas(m.subgroup, temperamentKernelBasis(m));
}
function mappingsEquivalent(a, b) {
  if (!same(a.subgroup, b.subgroup) || a.rank !== b.rank) return false;
  const rows = canonicalMapping(b).matrix;
  return canonicalMapping(a).matrix.every((r, i) => r.every((x, j) => x === rows[i][j]));
}
function joinVals(vals) {
  const v = vals[0];
  check(
    !!v && vals.length <= 64 && vals.every((x) => same(x.subgroup, v.subgroup)),
    "Expected 1\u201364 vals on a common basis."
  );
  return mappingFromCommas(
    v.subgroup,
    integerNullspace(
      vals.map((x) => x.entries),
      v.subgroup.dimension
    )
  );
}
function joinTemperaments(a, b) {
  check(same(a.subgroup, b.subgroup));
  return mappingFromCommas(
    a.subgroup,
    integerNullspace([...a.matrix, ...b.matrix], a.subgroup.dimension)
  );
}
function meetTemperaments(a, b) {
  check(same(a.subgroup, b.subgroup));
  return mappingFromCommas(a.subgroup, [
    ...temperamentKernelBasis(a),
    ...temperamentKernelBasis(b)
  ]);
}
function supportingEdos(m, max, equave = octave) {
  check(max > 0n && max <= 512n, "Search size must be 1\u2013512.");
  const kernel = temperamentKernelBasis(m), result = [];
  for (let n2 = 1n; n2 <= max; n2++) {
    const val = patentVal(n2, m.subgroup, equave);
    if (kernel.every((c) => dotInteger(val.entries, c) === 0n)) result.push(n2);
  }
  return result;
}
function rebaseTemperament(m, target) {
  check(
    m.subgroup.dimension === target.dimension && m.subgroup.basis.every((x) => subgroupCoordinates(target, x) !== null)
  );
  const cols = target.basis.map((x) => {
    const v = subgroupCoordinates(m.subgroup, x);
    check(v !== null);
    return mapSubgroupCoordinates(m, v);
  });
  return createMapping(
    target,
    m.matrix.map((_, i) => cols.map((col) => col[i]))
  );
}
function temperamentComplexity(m) {
  const rows = canonicalMapping(m).matrix;
  const gram = rows.map((r) => rows.map((c) => dotInteger(r, c)));
  let previous = 1n;
  for (let k = 0; k < rows.length - 1; k++) {
    const pivot = gram[k][k];
    for (let i = k + 1; i < rows.length; i++)
      for (let j = k + 1; j < rows.length; j++) {
        gram[i][j] = (gram[i][j] * pivot - gram[i][k] * gram[k][j]) / previous;
      }
    previous = pivot;
  }
  return {
    rank: m.rank,
    nullity: m.nullity,
    imageIndex: m.imageIndex,
    squaredCovolume: gram[m.rank - 1][m.rank - 1]
  };
}

// src/notations/monzo.ts
var join = (values) => values.map((value) => value.toString()).join(" ");
function formatMonzo(monzo) {
  return `[${join(monzo.exponents)}\u27E9`;
}
function formatVal(val) {
  return `\u27E8${join(val.entries)}]`;
}
function formatMapping(mapping) {
  return `[${("matrix" in mapping ? mapping.matrix : mapping.rows).map((row) => `\u27E8${join(row)}]`).join(" ")}}`;
}
function parseEntries(text, open, close, kind, basis) {
  if (text.length > 4096) throw new InvariantViolationError("Vector notation length exceeded.");
  const trimmed = text.trim();
  if (!open.test(trimmed) || !close.test(trimmed)) {
    throw new InvariantViolationError(`Not a ${kind}: "${text}".`);
  }
  const inner = trimmed.replace(open, "").replace(close, "").trim();
  const tokens = inner.length === 0 ? [] : inner.split(/[\s,]+/);
  if (tokens.some((token) => !/^[+-]?\d{1,39}$/.test(token))) {
    throw new InvariantViolationError(`A ${kind} holds whole numbers only: "${text}".`);
  }
  if (tokens.length !== basis.primes.length) {
    throw new InvariantViolationError(
      `A ${kind} on this basis needs ${basis.primes.length} entries; got ${tokens.length}.`
    );
  }
  return tokens.map((token) => BigInt(token));
}
function parseMonzo(text, basis) {
  return createMonzo(basis, parseEntries(text, /^\[/, /[⟩>]$/, "monzo", basis));
}
function parseVal(text, basis) {
  return createVal(basis, parseEntries(text, /^[⟨<]/, /\]$/, "val", basis));
}
function parseMapping(text, basis) {
  const s = text.trim();
  if (s.length > 65536 || !/^\[(?:\s*[⟨<][^\]]+\])+\s*\}$/.test(s))
    throw new InvariantViolationError("Expected a bracketed mapping.");
  const rows = s.match(/[⟨<][^\]]+\]/g);
  if (rows.length > 16) throw new InvariantViolationError("Mapping row limit exceeded.");
  return createMapping(
    basis,
    rows.map((row) => parseVal(row, basis).entries)
  );
}

// src/notations/ed.ts
function parseEdStep(input) {
  const match = /^([+-]?\d{1,78})\\(\d{1,78})(?:<(\d{1,1024}(?:\/\d{1,1024})?)>)?$/.exec(
    input.trim()
  );
  if (!match) throw new InvariantViolationError("Expected k\\N or k\\N<P>.");
  return makeEdStepExpr(BigInt(match[1]), BigInt(match[2]), parseFraction(match[3] ?? "2"));
}
function formatEdStep(step) {
  return step.steps + "\\" + step.divisions + (step.period.eq(BigRational.from(2n)) ? "" : "<" + step.period.toFractionString() + ">");
}
function parseExactInterval(text) {
  const s = text.trim();
  if (s.startsWith("key:")) return parseIntervalValueKey(s.slice(4));
  if (!s || s.length > 8192) throw new InvariantViolationError("Invalid interval text length.");
  if (s.includes("\\")) return normalizeIntervalValue(parseEdStep(s));
  const parts = s.split(/[*·×]/).map((part) => {
    const match = /^(\(\s*\d+(?:\s*\/\s*\d+)?\s*\)|\d+(?:\s*\/\s*\d+)?)(?:\s*\^\s*(\(\s*-?\d+(?:\s*\/\s*\d+)?\s*\)|-?\d+(?:\s*\/\s*\d+)?))?$/.exec(
      part.trim()
    );
    if (!match)
      throw new InvariantViolationError("Expected an exact ratio, ED step or rational power.");
    const read = (x) => parseFraction(x.replace(/[()\s]/g, ""));
    return { base: makeRationalExpr(read(match[1])), exponent: read(match[2] ?? "1") };
  });
  const values = normalizeIntervalValues(parts.map((x) => x.base));
  return values.map((v, i) => powerIntervalValue(v, parts[i].exponent)).reduce(composeIntervalValues);
}
function formatExactInterval(v) {
  if (v.terms.every((t) => t.exponent.den === 1n))
    return intervalValueToRational(v).toFractionString();
  return v.terms.map(
    ({ prime, exponent: e }) => prime + "^(" + (e.den === 1n ? String(e.num) : e.toFractionString()) + ")"
  ).join("\xB7");
}

// src/complexity/exact.ts
function exactComplexityOfMonzo(monzo) {
  if (monzo.basis.primes.length !== monzo.exponents.length) {
    throw new InvariantViolationError(
      "Monzo exponent vector length must match basis length."
    );
  }
  let supportSize = 0;
  let maxAbsExponent = 0n;
  let maxNumeratorExponent = 0n;
  let maxDenominatorExponent = 0n;
  for (let i = 0; i < monzo.exponents.length; i += 1) {
    const exponent = monzo.exponents[i];
    if (exponent === void 0) {
      throw new InvariantViolationError(
        "Monzo exponent vector contains an undefined entry."
      );
    }
    if (exponent !== 0n) {
      supportSize += 1;
    }
    const absExponent = exponent < 0n ? -exponent : exponent;
    if (absExponent > maxAbsExponent) {
      maxAbsExponent = absExponent;
    }
    if (exponent > maxNumeratorExponent) {
      maxNumeratorExponent = exponent;
    }
    const denominatorExponent = exponent < 0n ? -exponent : 0n;
    if (denominatorExponent > maxDenominatorExponent) {
      maxDenominatorExponent = denominatorExponent;
    }
  }
  return {
    supportSize,
    maxAbsExponent,
    maxNumeratorExponent,
    maxDenominatorExponent
  };
}
function exactComplexityOfBigRational(ratio) {
  if (ratio.num <= 0n) {
    throw new InvariantViolationError(
      "Exact complexity is defined only for strictly positive intervals."
    );
  }
  const { monzo } = toMonzoAutoBasis(ratio);
  return exactComplexityOfMonzo(monzo);
}

// src/ji/classify.ts
function removeFactorsOfTwo(n2) {
  while (n2 % 2n === 0n) {
    n2 /= 2n;
  }
  return n2;
}
function oddLimitOfBigRational(x) {
  if (x.num <= 0n) {
    throw new InvariantViolationError(
      "Odd limit is defined only for strictly positive intervals."
    );
  }
  const absNum = x.num < 0n ? -x.num : x.num;
  const absDen = x.den < 0n ? -x.den : x.den;
  const oddNum = removeFactorsOfTwo(absNum);
  const oddDen = removeFactorsOfTwo(absDen);
  return oddNum >= oddDen ? oddNum : oddDen;
}
function ensurePositiveInterval(x) {
  if (x.num <= 0n) {
    throw new InvariantViolationError(
      "Classification is defined only for strictly positive intervals."
    );
  }
}
function primesUsedByRatio(x) {
  const numeratorFactors = factorInteger(x.num);
  const denominatorFactors = factorInteger(x.den);
  const primeSet = /* @__PURE__ */ new Set();
  for (const factor of numeratorFactors.factors) {
    primeSet.add(factor.prime);
  }
  for (const factor of denominatorFactors.factors) {
    primeSet.add(factor.prime);
  }
  return [...primeSet].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
}
function primeLimitOfBigRational(x) {
  ensurePositiveInterval(x);
  const usedPrimes = primesUsedByRatio(x);
  if (usedPrimes.length === 0) {
    return 1n;
  }
  const largest = usedPrimes[usedPrimes.length - 1];
  if (largest === void 0) {
    throw new InvariantViolationError("Prime limit calculation failed.");
  }
  return largest;
}
function isInPrimeSubgroup(x, subgroup2) {
  ensurePositiveInterval(x);
  const canonicalSubgroup = createPrimeBasis(subgroup2.primes);
  const usedPrimes = primesUsedByRatio(x);
  for (const prime of usedPrimes) {
    if (!hasPrimeInBasis(canonicalSubgroup, prime)) {
      return false;
    }
  }
  return true;
}
function classifyJiInterval(x) {
  ensurePositiveInterval(x);
  return {
    oddLimit: oddLimitOfBigRational(x),
    primeLimit: primeLimitOfBigRational(x),
    complexity: exactComplexityOfBigRational(x)
  };
}
function classifyJiIntervalInSubgroup(x, subgroup2) {
  const base = classifyJiInterval(x);
  return {
    ...base,
    inSubgroup: isInPrimeSubgroup(x, subgroup2)
  };
}

// src/ji/sets.ts
function canonicalizeJiIntervalSet(intervals, order = "structural") {
  return canonicalizeExactIntervalSet(intervals, order);
}
function jiIntervalStructuralKey(interval) {
  return intervalStructuralKey(interval);
}

// src/ji/generate.ts
function assertPositiveBound(name, value) {
  if (value <= 0n) {
    throw new InvariantViolationError(`${name} must be a strictly positive integer.`);
  }
}
function canonicalSubgroupOrUndefined(subgroup2) {
  if (subgroup2 === void 0) {
    return void 0;
  }
  return createPrimeBasis(subgroup2.primes);
}
function passesConstraints(interval, constraints, subgroup2) {
  if (constraints.maxNumerator !== void 0 && interval.num > constraints.maxNumerator) {
    return false;
  }
  if (constraints.maxDenominator !== void 0 && interval.den > constraints.maxDenominator) {
    return false;
  }
  if (constraints.maxOddLimit !== void 0) {
    if (oddLimitOfBigRational(interval) > constraints.maxOddLimit) {
      return false;
    }
  }
  if (constraints.maxPrimeLimit !== void 0) {
    if (primeLimitOfBigRational(interval) > constraints.maxPrimeLimit) {
      return false;
    }
  }
  if (subgroup2 !== void 0 && !isInPrimeSubgroup(interval, subgroup2)) {
    return false;
  }
  return true;
}
function generateJiIntervals(constraints) {
  assertPositiveBound("searchMaxNumerator", constraints.searchMaxNumerator);
  assertPositiveBound("searchMaxDenominator", constraints.searchMaxDenominator);
  if (constraints.maxNumerator !== void 0) {
    assertPositiveBound("maxNumerator", constraints.maxNumerator);
  }
  if (constraints.maxDenominator !== void 0) {
    assertPositiveBound("maxDenominator", constraints.maxDenominator);
  }
  if (constraints.maxOddLimit !== void 0) {
    assertPositiveBound("maxOddLimit", constraints.maxOddLimit);
  }
  if (constraints.maxPrimeLimit !== void 0) {
    assertPositiveBound("maxPrimeLimit", constraints.maxPrimeLimit);
  }
  const subgroup2 = canonicalSubgroupOrUndefined(constraints.subgroup);
  const candidates = [];
  for (let num = 1n; num <= constraints.searchMaxNumerator; num += 1n) {
    for (let den = 1n; den <= constraints.searchMaxDenominator; den += 1n) {
      const reduced = BigRational.from(num, den);
      if (passesConstraints(reduced, constraints, subgroup2)) {
        candidates.push(reduced);
      }
    }
  }
  return canonicalizeJiIntervalSet(candidates, constraints.order ?? "structural");
}

// src/period/mod.ts
function applyPeriodShift(expr, period, shift) {
  if (shift === 0n) {
    return canonicalizeIntervalExpr(expr);
  }
  return canonicalizeIntervalExpr(
    makeMulExpr([expr, makePowExpr(period, shift)])
  );
}
function createSymbolicPeriodClass(period, representative, shift = 0n) {
  return {
    period: canonicalizeIntervalExpr(period),
    representative: canonicalizeIntervalExpr(representative),
    shift
  };
}
function canonicalizeSymbolicPeriodClass(input) {
  return createSymbolicPeriodClass(input.period, input.representative, input.shift);
}
function reduceExactIntervalExprToPeriodClass(expr, period) {
  const canonicalPeriod = canonicalizeIntervalExpr(period);
  const periodRatio = evaluateIntervalExprExactly(canonicalPeriod);
  if (periodRatio.cmp(BigRational.from(1n, 1n)) <= 0) {
    throw new InvariantViolationError(
      "Period reduction requires a period strictly greater than 1/1."
    );
  }
  const exprRatio = evaluateIntervalExprExactly(canonicalizeIntervalExpr(expr));
  let representativeRatio = exprRatio;
  let shift = 0n;
  while (representativeRatio.cmp(periodRatio) >= 0) {
    representativeRatio = representativeRatio.div(periodRatio);
    shift += 1n;
  }
  while (representativeRatio.cmp(BigRational.from(1n, 1n)) < 0) {
    representativeRatio = representativeRatio.mul(periodRatio);
    shift -= 1n;
  }
  return createSymbolicPeriodClass(
    canonicalPeriod,
    makeRationalExpr(representativeRatio),
    shift
  );
}

// src/period/ordering.ts
function compareLexicographic2(a, b) {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}
function compareBigInt(a, b) {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}
function compareSymbolicPeriodClass(a, b) {
  const left = canonicalizeSymbolicPeriodClass(a);
  const right = canonicalizeSymbolicPeriodClass(b);
  const periodOrder = compareLexicographic2(
    intervalExprStructuralKey(left.period),
    intervalExprStructuralKey(right.period)
  );
  if (periodOrder !== 0) {
    return periodOrder;
  }
  const representativeOrder = compareLexicographic2(
    intervalExprStructuralKey(left.representative),
    intervalExprStructuralKey(right.representative)
  );
  if (representativeOrder !== 0) {
    return representativeOrder;
  }
  return compareBigInt(left.shift, right.shift);
}

// src/generators/iterate.ts
function iterateGenerator(request) {
  if (request.steps < 1n) {
    throw new InvariantViolationError(
      "Generator iteration requires steps >= 1."
    );
  }
  const generator = canonicalizeIntervalExpr(request.generator);
  const start = canonicalizeIntervalExpr(request.start);
  evaluateIntervalExprExactly(generator);
  evaluateIntervalExprExactly(start);
  const states = [];
  for (let step = 0n; step < request.steps; step += 1n) {
    const value = step === 0n ? start : canonicalizeIntervalExpr(
      makeMulExpr([start, makePowExpr(generator, step)])
    );
    states.push({
      step,
      value
    });
  }
  return states;
}

// src/generators/stack.ts
function compareRepresentativeNumeric(a, b) {
  const left = evaluateIntervalExprExactly(a);
  const right = evaluateIntervalExprExactly(b);
  const ratioOrder = left.cmp(right);
  if (ratioOrder !== 0) {
    return ratioOrder;
  }
  return compareIntervalExprStructural(a, b);
}
function buildGeneratorStack(input) {
  if (input.count < 1n) {
    throw new InvariantViolationError("Generator stack requires count >= 1.");
  }
  const includeUnison = input.includeUnison ?? true;
  const order = input.order ?? "structural";
  const iteration = iterateGenerator({
    generator: input.generator,
    start: makeRationalExpr(BigRational.from(1n, 1n)),
    steps: input.count
  });
  const periodClass = reduceExactIntervalExprToPeriodClass(
    makeRationalExpr(BigRational.from(1n, 1n)),
    input.period
  );
  const dedup = /* @__PURE__ */ new Map();
  for (const state of iteration) {
    if (!includeUnison && state.step === 0n) {
      continue;
    }
    const reduced = reduceExactIntervalExprToPeriodClass(state.value, input.period);
    const key = intervalExprStructuralKey(reduced.representative);
    if (!dedup.has(key)) {
      dedup.set(key, reduced.representative);
    }
  }
  const members = [...dedup.values()];
  if (members.length < 1) {
    throw new InvariantViolationError(
      "Generator stack produced no members after filtering."
    );
  }
  members.sort((left, right) => {
    if (order === "numeric") {
      return compareRepresentativeNumeric(left, right);
    }
    return compareIntervalExprStructural(left, right);
  });
  return {
    periodClass,
    members
  };
}

// src/scales/build/fromGenerator.ts
function buildScaleFromGenerator(input) {
  const stackInput = {
    generator: input.generator,
    period: input.period,
    count: input.count,
    ...input.includeUnison !== void 0 ? { includeUnison: input.includeUnison } : {},
    ...input.order !== void 0 ? { order: input.order } : {}
  };
  const stack = buildGeneratorStack({
    ...stackInput
  });
  return {
    periodClass: stack.periodClass,
    members: stack.members
  };
}

// src/scales/build/fromIntervals.ts
function compareRepresentativeNumeric2(a, b) {
  const left = evaluateIntervalExprExactly(a);
  const right = evaluateIntervalExprExactly(b);
  const ratioOrder = left.cmp(right);
  if (ratioOrder !== 0) {
    return ratioOrder;
  }
  return compareIntervalExprStructural(a, b);
}
function buildScaleFromIntervals(input) {
  const includeUnison = input.includeUnison ?? true;
  const order = input.order ?? "structural";
  const dedup = /* @__PURE__ */ new Map();
  const periodClass = reduceExactIntervalExprToPeriodClass(
    makeRationalExpr(BigRational.from(1n, 1n)),
    input.period
  );
  if (includeUnison) {
    const unison = reduceExactIntervalExprToPeriodClass(
      makeRationalExpr(BigRational.from(1n, 1n)),
      input.period
    );
    dedup.set(intervalExprStructuralKey(unison.representative), unison.representative);
  }
  for (const interval of input.intervals) {
    const reduced = reduceExactIntervalExprToPeriodClass(interval, input.period);
    const key = intervalExprStructuralKey(reduced.representative);
    if (!dedup.has(key)) {
      dedup.set(key, reduced.representative);
    }
  }
  const members = [...dedup.values()];
  if (members.length < 1) {
    throw new InvariantViolationError(
      "Scale construction from intervals produced no members."
    );
  }
  members.sort((left, right) => {
    if (order === "numeric") {
      return compareRepresentativeNumeric2(left, right);
    }
    return compareIntervalExprStructural(left, right);
  });
  return {
    periodClass,
    members
  };
}

// src/scales/pattern/stepPattern.ts
function compareBigRationalAscending(a, b) {
  const order = a.cmp(b);
  if (order !== 0) {
    return order;
  }
  const left = a.toFractionString();
  const right = b.toFractionString();
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}
function compareBigRationalDescending(a, b) {
  const order = b.cmp(a);
  if (order !== 0) {
    return order;
  }
  const left = a.toFractionString();
  const right = b.toFractionString();
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}
function normalizeScaleMembersExact(scale) {
  if (scale.members.length < 1) {
    throw new InvariantViolationError("Scale step-pattern analysis requires at least one member.");
  }
  const dedup = /* @__PURE__ */ new Map();
  for (const member of scale.members) {
    const ratio = evaluateIntervalExprExactly(member);
    dedup.set(ratio.toFractionString(), ratio);
  }
  const members = [...dedup.values()];
  if (members.length < 1) {
    throw new InvariantViolationError("Scale step-pattern analysis produced no exact members.");
  }
  members.sort((left, right) => compareBigRationalAscending(left, right));
  return members;
}
function buildExactScaleStepPattern(scale) {
  const period = evaluateIntervalExprExactly(scale.periodClass.period);
  if (period.cmp(BigRational.from(1n, 1n)) <= 0) {
    throw new InvariantViolationError(
      "Scale step-pattern analysis requires a period strictly greater than 1/1."
    );
  }
  const membersAscending = normalizeScaleMembersExact(scale);
  const cyclicSteps = [];
  for (let index = 0; index < membersAscending.length; index += 1) {
    const left = membersAscending[index];
    if (left === void 0) {
      throw new InvariantViolationError("Scale step-pattern analysis encountered an undefined member.");
    }
    let stepSize;
    if (index + 1 < membersAscending.length) {
      const right = membersAscending[index + 1];
      if (right === void 0) {
        throw new InvariantViolationError(
          "Scale step-pattern analysis encountered an undefined adjacent member."
        );
      }
      stepSize = right.div(left);
    } else {
      stepSize = period.mul(membersAscending[0]).div(left);
    }
    cyclicSteps.push({
      index: BigInt(index),
      size: stepSize
    });
  }
  const distinct = /* @__PURE__ */ new Map();
  for (const step of cyclicSteps) {
    distinct.set(step.size.toFractionString(), step.size);
  }
  const distinctStepSizesDesc = [...distinct.values()].sort(
    (left, right) => compareBigRationalDescending(left, right)
  );
  return {
    period,
    membersAscending,
    cyclicSteps,
    distinctStepSizesDesc
  };
}
function countStepSizes(pattern) {
  const counts = /* @__PURE__ */ new Map();
  for (const stepSize of pattern.distinctStepSizesDesc) {
    counts.set(stepSize.toFractionString(), 0n);
  }
  for (const step of pattern.cyclicSteps) {
    const key = step.size.toFractionString();
    const current = counts.get(key) ?? 0n;
    counts.set(key, current + 1n);
  }
  return counts;
}
function formatCanonicalMv2Notation(largeCount, smallCount) {
  if (largeCount < 0n || smallCount < 0n) {
    throw new InvariantViolationError("MV2 notation counts must be >= 0.");
  }
  if (largeCount === 0n && smallCount === 0n) {
    throw new InvariantViolationError(
      "MV2 notation requires at least one non-zero step count."
    );
  }
  return `${largeCount.toString()}L ${smallCount.toString()}s`;
}

// src/scales/pattern/canonicalize.ts
function parseNotationToken(token) {
  const match = /^([+-]?\d+)([a-zA-Z])$/.exec(token);
  if (match === null) {
    throw new InvariantViolationError(
      "MV2 notation token must be an integer count followed by L or s."
    );
  }
  const countRaw = match[1];
  const labelRaw = match[2];
  if (countRaw === void 0 || labelRaw === void 0) {
    throw new InvariantViolationError("MV2 notation token parse failed.");
  }
  let count;
  try {
    count = BigInt(countRaw);
  } catch {
    throw new InvariantViolationError("MV2 notation count must be an integer.");
  }
  const lowered = labelRaw.toLowerCase();
  if (lowered !== "l" && lowered !== "s") {
    throw new InvariantViolationError("MV2 notation supports only L and s labels.");
  }
  return {
    label: lowered,
    count
  };
}
function canonicalizeMv2StepCounts(input) {
  if (input.largeCount < 0n || input.smallCount < 0n) {
    throw new InvariantViolationError("MV2 step counts must be >= 0.");
  }
  if (input.largeCount === 0n && input.smallCount === 0n) {
    throw new InvariantViolationError("MV2 step counts cannot both be zero.");
  }
  return {
    largeCount: input.largeCount,
    smallCount: input.smallCount
  };
}
function canonicalizeMv2NotationString(input) {
  const tokens = input.trim().split(/\s+/).filter((token) => token.length > 0);
  if (tokens.length !== 2) {
    throw new InvariantViolationError("MV2 notation must contain exactly two tokens.");
  }
  let largeCount = null;
  let smallCount = null;
  for (const token of tokens) {
    const parsed = parseNotationToken(token);
    if (parsed.label === "l") {
      if (largeCount !== null) {
        throw new InvariantViolationError("MV2 notation must include exactly one L token.");
      }
      largeCount = parsed.count;
    } else {
      if (smallCount !== null) {
        throw new InvariantViolationError("MV2 notation must include exactly one s token.");
      }
      smallCount = parsed.count;
    }
  }
  if (largeCount === null || smallCount === null) {
    throw new InvariantViolationError("MV2 notation must include both L and s tokens.");
  }
  const canonical = canonicalizeMv2StepCounts({
    largeCount,
    smallCount
  });
  return formatCanonicalMv2Notation(canonical.largeCount, canonical.smallCount);
}

// src/scales/pattern/parse.ts
function parseMv2Notation(input) {
  const canonical = canonicalizeMv2NotationString(input);
  const match = /^(\d+)L (\d+)s$/.exec(canonical);
  if (match === null) {
    throw new InvariantViolationError("Canonical MV2 notation parse failed.");
  }
  const largeRaw = match[1];
  const smallRaw = match[2];
  if (largeRaw === void 0 || smallRaw === void 0) {
    throw new InvariantViolationError("Canonical MV2 notation parse captured undefined groups.");
  }
  return {
    largeCount: BigInt(largeRaw),
    smallCount: BigInt(smallRaw),
    canonical
  };
}

// src/scales/analyze/mv2.ts
function requireStepCount(counts, step, label) {
  const count = counts.get(step.toFractionString());
  if (count === void 0) {
    throw new InvariantViolationError(`MV2 analysis failed to resolve ${label} step count.`);
  }
  return count;
}
function isBalancedTwoSizeCycle(pattern) {
  const steps = pattern.cyclicSteps, n2 = steps.length;
  if (n2 < 2 || pattern.distinctStepSizesDesc.length !== 2) return false;
  const large = pattern.distinctStepSizesDesc[0], bits = steps.map((s) => s.size.eq(large) ? 1 : 0);
  for (let k = 1; k < n2; k++) {
    let c = bits.slice(0, k).reduce((a, b) => a + b, 0), lo = c, hi = c;
    for (let i = 1; i < n2; i++) {
      c += bits[(i + k - 1) % n2] - bits[i - 1];
      lo = Math.min(lo, c);
      hi = Math.max(hi, c);
      if (hi - lo > 1) return false;
    }
  }
  return true;
}
function analyzeMv2(scale) {
  const pattern = buildExactScaleStepPattern(scale);
  const counts = countStepSizes(pattern);
  const classCount = counts.size;
  if (classCount < 1) {
    throw new InvariantViolationError("MV2 analysis requires at least one step class.");
  }
  const stepCount = BigInt(pattern.cyclicSteps.length);
  if (classCount === 1) {
    const largeStep = pattern.distinctStepSizesDesc[0];
    if (largeStep === void 0) {
      throw new InvariantViolationError("MV2 analysis failed to resolve the degenerate step class.");
    }
    const largeCount = requireStepCount(counts, largeStep, "large");
    return {
      isMv2: true,
      isMos: false,
      distinctStepClassCount: classCount,
      stepCount,
      isDegenerateEqualStep: true,
      notation: formatCanonicalMv2Notation(largeCount, 0n),
      largeStep,
      smallStep: null,
      largeCount,
      smallCount: 0n
    };
  }
  if (classCount === 2) {
    const largeStep = pattern.distinctStepSizesDesc[0];
    const smallStep = pattern.distinctStepSizesDesc[1];
    if (largeStep === void 0 || smallStep === void 0) {
      throw new InvariantViolationError("MV2 analysis failed to resolve both step classes.");
    }
    const largeCount = requireStepCount(counts, largeStep, "large");
    const smallCount = requireStepCount(counts, smallStep, "small");
    return {
      isMv2: true,
      isMos: isBalancedTwoSizeCycle(pattern),
      distinctStepClassCount: classCount,
      stepCount,
      isDegenerateEqualStep: false,
      notation: formatCanonicalMv2Notation(largeCount, smallCount),
      largeStep,
      smallStep,
      largeCount,
      smallCount
    };
  }
  return {
    isMv2: false,
    isMos: false,
    distinctStepClassCount: classCount,
    stepCount,
    isDegenerateEqualStep: false,
    notation: null,
    largeStep: null,
    smallStep: null,
    largeCount: null,
    smallCount: null
  };
}
function isMv2(scale) {
  return analyzeMv2(scale).isMv2;
}

// src/scales/analyze/mv3.ts
function analyzeMv3(scale) {
  const pattern = buildExactScaleStepPattern(scale);
  const counts = countStepSizes(pattern);
  const classCount = counts.size;
  const stepCount = BigInt(pattern.cyclicSteps.length);
  if (classCount !== 3) {
    return {
      isMv3: false,
      distinctStepClassCount: classCount,
      stepCount,
      classes: []
    };
  }
  const labels = ["L", "m", "s"];
  const classes = [];
  for (let index = 0; index < labels.length; index += 1) {
    const label = labels[index];
    if (label === void 0) {
      throw new InvariantViolationError("MV3 analysis failed to resolve an MV3 label.");
    }
    const size = pattern.distinctStepSizesDesc[index];
    if (size === void 0) {
      throw new InvariantViolationError("MV3 analysis failed to resolve all three step classes.");
    }
    const count = counts.get(size.toFractionString());
    if (count === void 0) {
      throw new InvariantViolationError("MV3 analysis failed to resolve a step-class count.");
    }
    classes.push({
      label,
      size,
      count
    });
  }
  return {
    isMv3: true,
    distinctStepClassCount: classCount,
    stepCount,
    classes
  };
}
function isMv3(scale) {
  return analyzeMv3(scale).isMv3;
}

// src/scales/analyze/constantStructure.ts
function compareBigRationalAscending2(a, b) {
  const order = a.cmp(b);
  if (order !== 0) {
    return order;
  }
  const left = a.toFractionString();
  const right = b.toFractionString();
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}
function analyzeConstantStructure(scale) {
  const pattern = buildExactScaleStepPattern(scale);
  const period = pattern.period;
  const members = pattern.membersAscending;
  const cardinality = BigInt(members.length);
  const byDistance = [];
  for (let genericDistance = 1; genericDistance < members.length; genericDistance += 1) {
    const specific = /* @__PURE__ */ new Map();
    for (let start = 0; start < members.length; start += 1) {
      const startValue = members[start];
      if (startValue === void 0) {
        throw new InvariantViolationError(
          "Constant-structure analysis encountered an undefined scale member."
        );
      }
      const rawEndIndex = start + genericDistance;
      let interval;
      if (rawEndIndex < members.length) {
        const endValue = members[rawEndIndex];
        if (endValue === void 0) {
          throw new InvariantViolationError(
            "Constant-structure analysis encountered an undefined target member."
          );
        }
        interval = endValue.div(startValue);
      } else {
        const wrappedIndex = rawEndIndex % members.length;
        const wrappedValue = members[wrappedIndex];
        if (wrappedValue === void 0) {
          throw new InvariantViolationError(
            "Constant-structure analysis encountered an undefined wrapped member."
          );
        }
        interval = wrappedValue.mul(period).div(startValue);
      }
      specific.set(interval.toFractionString(), interval);
    }
    const specificIntervalsAsc = [...specific.values()].sort(
      (left, right) => compareBigRationalAscending2(left, right)
    );
    byDistance.push({
      genericDistance: BigInt(genericDistance),
      distinctSpecificIntervalCount: specific.size,
      specificIntervalsAsc
    });
  }
  const seenSpecific = /* @__PURE__ */ new Set();
  const isConstantStructure2 = byDistance.every((summary) => summary.specificIntervalsAsc.every((interval) => {
    const key = interval.toFractionString();
    if (seenSpecific.has(key)) return false;
    seenSpecific.add(key);
    return true;
  }));
  return {
    isConstantStructure: isConstantStructure2,
    cardinality,
    byDistance
  };
}
function isConstantStructure(scale) {
  return analyzeConstantStructure(scale).isConstantStructure;
}

// src/convert/continuousPitch.ts
function continuousFinite(value, label) {
  if (!Number.isFinite(value)) {
    throw new InvariantViolationError(label + " must be finite.");
  }
  return value;
}
function continuousPositive(value, label) {
  continuousFinite(value, label);
  if (value <= 0) {
    throw new InvariantViolationError(label + " must be positive.");
  }
  return value;
}
function continuousIndex(value) {
  if (!Number.isSafeInteger(value)) {
    throw new InvariantViolationError("Period index exceeds safe integer range.");
  }
  return value === 0 ? 0 : value;
}
function ratioToCents(ratio) {
  return 1200 * Math.log2(continuousPositive(ratio, "Ratio"));
}
function centsToRatio(cents) {
  return continuousPositive(2 ** (continuousFinite(cents, "Cents") / 1200), "Evaluated ratio");
}
function hzToPitch(hz) {
  return ratioToCents(continuousPositive(hz, "Frequency"));
}
function pitchToHz(pitch) {
  return centsToRatio(pitch);
}
function intervalBetween(fromPitch, toPitch) {
  return continuousFinite(
    continuousFinite(toPitch, "Target pitch") - continuousFinite(fromPitch, "Source pitch"),
    "Interval"
  );
}
function transpose(pitch, cents) {
  return continuousFinite(
    continuousFinite(pitch, "Pitch") + continuousFinite(cents, "Interval"),
    "Transposed pitch"
  );
}
function hzToRelativePitch(hz, rootHz) {
  return intervalBetween(hzToPitch(rootHz), hzToPitch(hz));
}
function relativePitchToHz(cents, rootHz) {
  return pitchToHz(transpose(hzToPitch(rootHz), cents));
}
function interpolatePitch(from, to, fraction) {
  continuousFinite(from, "Source pitch");
  continuousFinite(to, "Target pitch");
  continuousFinite(fraction, "Interpolation fraction");
  if (fraction < 0 || fraction > 1) {
    throw new InvariantViolationError("Interpolation fraction must be in [0, 1].");
  }
  return continuousFinite(from * (1 - fraction) + to * fraction, "Interpolated pitch");
}
function periodPitch(rootPitch, periodCents, index) {
  continuousPositive(periodCents, "Period");
  return transpose(rootPitch, continuousIndex(index) * periodCents);
}
function reduceToPeriod(pitch, rootPitch, periodCents) {
  continuousPositive(periodCents, "Period");
  const remainder = intervalBetween(rootPitch, pitch) % periodCents;
  const result = remainder < 0 ? remainder + periodCents : remainder;
  return result === 0 || result === periodCents ? 0 : result;
}
function nearestPeriodPitch(pitch, rootPitch, periodCents) {
  continuousPositive(periodCents, "Period");
  const index = continuousIndex(Math.round(intervalBetween(rootPitch, pitch) / periodCents));
  return { index, pitch: periodPitch(rootPitch, periodCents, index) };
}
function periodGuidesInRange(minPitch, maxPitch, rootPitch, periodCents, maxGuides = 4096) {
  continuousPositive(periodCents, "Period");
  continuousFinite(rootPitch, "Root pitch");
  if (intervalBetween(minPitch, maxPitch) < 0) {
    throw new InvariantViolationError("Pitch range must be ordered.");
  }
  if (!Number.isSafeInteger(maxGuides) || maxGuides < 1 || maxGuides > 1e5) {
    throw new InvariantViolationError("Guide limit must be an integer in [1, 100000].");
  }
  let first = continuousIndex(Math.floor(intervalBetween(rootPitch, minPitch) / periodCents));
  let last = continuousIndex(Math.ceil(intervalBetween(rootPitch, maxPitch) / periodCents));
  if (periodPitch(rootPitch, periodCents, first) < minPitch) first = continuousIndex(first + 1);
  if (periodPitch(rootPitch, periodCents, last) > maxPitch) last = continuousIndex(last - 1);
  if (last < first) return [];
  const count = last - first + 1;
  if (!Number.isSafeInteger(count) || count > maxGuides) {
    throw new InvariantViolationError("Requested period guides exceed the guide limit.");
  }
  const guides = [];
  let previous = -Infinity;
  for (let i = 0; i < count; i += 1) {
    const index = continuousIndex(first + i);
    const pitch = periodPitch(rootPitch, periodCents, index);
    if (pitch < minPitch || pitch > maxPitch || pitch <= previous) {
      throw new InvariantViolationError("Period guides cannot be represented at this precision.");
    }
    guides.push({ index, pitch });
    previous = pitch;
  }
  return guides;
}

// src/tuning/reference.ts
var TUNING_REFERENCE_LIMITS = Object.freeze({ members: 512, terms: 4096, positions: 512, index: 1e6, comparisons: 8192, text: 1048576 });
var TUNING_REFERENCE_FORMAT = "xen-tuning-reference-v1";
var trKnown = /* @__PURE__ */ new WeakSet();
var trOne = normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
function trFail(msg) {
  throw new InvariantViolationError("Tuning reference: " + msg);
}
function trRecord(o, required, optional = []) {
  if (!o || typeof o !== "object" || Array.isArray(o) || Object.keys(o).some((k) => !required.includes(k) && !optional.includes(k)) || required.some((k) => !Object.prototype.hasOwnProperty.call(o, k))) trFail("invalid record fields.");
}
function trId(id) {
  if (typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id)) trFail("invalid identity.");
  return id;
}
function trLabel(label) {
  if (typeof label !== "string" || label.length > 256) trFail("invalid label.");
  return label;
}
function trIndex(i) {
  if (typeof i !== "bigint" || i < -BigInt(TUNING_REFERENCE_LIMITS.index) || i > BigInt(TUNING_REFERENCE_LIMITS.index)) trFail("period index limit exceeded.");
  return i;
}
function trCheck(t) {
  if (!trKnown.has(t)) trFail("expected validated tuning reference.");
  return t;
}
function trPeriod(p) {
  if (compareIntervalValues(p, trOne) <= 0) trFail("period must exceed unison.");
  return p;
}
function trProportional(value, period) {
  intervalValueKey(value);
  intervalValueKey(period);
  if (value.terms.length === 0) return BigRational.from(0n);
  if (value.terms.length !== period.terms.length) return null;
  const first = period.terms[0], vfirst = value.terms[0];
  if (first.prime !== vfirst.prime) return null;
  const q2 = vfirst.exponent.div(first.exponent);
  for (let i = 0; i < period.terms.length; i++) {
    const p = period.terms[i], v = value.terms[i];
    if (p.prime !== v.prime || !p.exponent.mul(q2).eq(v.exponent)) return null;
  }
  return q2;
}
function trFloor(q2) {
  const n2 = q2.num / q2.den;
  return q2.num < 0n && q2.num % q2.den !== 0n ? n2 - 1n : n2;
}
function reduceIntervalValueToPeriod(value, period) {
  trPeriod(period);
  intervalValueKey(value);
  const q2 = trProportional(value, period);
  let index;
  const power = (i) => powerIntervalValue(period, BigRational.from(trIndex(i)));
  if (q2 !== null) index = trIndex(trFloor(q2));
  else {
    const cmp = (i) => compareIntervalValues(value, power(i));
    let lo = 0n, hi = 0n;
    const limit = BigInt(TUNING_REFERENCE_LIMITS.index);
    if (compareIntervalValues(value, trOne) >= 0) {
      hi = 1n;
      while (cmp(hi) >= 0) {
        lo = hi;
        if (hi === limit) {
          if (compareIntervalValues(value, powerIntervalValue(period, BigRational.from(limit + 1n))) >= 0) trFail("period index limit exceeded.");
          return Object.freeze({ index: lo, remainder: divideIntervalValues(value, power(lo)) });
        }
        hi = hi * 2n > limit ? limit : hi * 2n;
      }
    } else {
      lo = -1n;
      while (cmp(lo) < 0) {
        hi = lo;
        if (lo === -limit) trFail("period index limit exceeded.");
        lo = lo * 2n < -limit ? -limit : lo * 2n;
      }
    }
    while (hi - lo > 1n) {
      const mid = lo + (hi - lo) / 2n;
      if (cmp(mid) >= 0) lo = mid;
      else hi = mid;
    }
    index = trIndex(lo);
  }
  return Object.freeze({ index, remainder: divideIntervalValues(value, power(index)) });
}
function createTuningReference(spec) {
  trRecord(spec, ["id", "rootHz", "period", "members"]);
  const id = trId(spec.id), rootHz = spec.rootHz, period = spec.period;
  if (!Number.isFinite(rootHz) || rootHz <= 0) trFail("reference frequency must be finite and positive.");
  if (period !== null) trPeriod(period);
  if (!Array.isArray(spec.members) || !spec.members.length || spec.members.length > TUNING_REFERENCE_LIMITS.members) trFail("member count limit or empty inventory.");
  const ids = /* @__PURE__ */ new Set();
  let terms = period?.terms.length ?? 0, comparisons = 0;
  const cmp = (a, b) => {
    if (++comparisons > TUNING_REFERENCE_LIMITS.comparisons) trFail("comparison work limit exceeded.");
    return compareIntervalValues(a, b);
  };
  const members = Array.from(spec.members, (m) => {
    trRecord(m, ["id", "interval"], ["label"]);
    const id2 = trId(m.id);
    if (ids.has(id2)) trFail("duplicate member identity.");
    ids.add(id2);
    intervalValueKey(m.interval);
    if ((terms += m.interval.terms.length) > TUNING_REFERENCE_LIMITS.terms) trFail("aggregate term limit exceeded.");
    if (period !== null && (cmp(m.interval, trOne) < 0 || cmp(m.interval, period) >= 0)) trFail("member outside half-open period.");
    return Object.freeze({ id: id2, interval: m.interval, ...Object.prototype.hasOwnProperty.call(m, "label") ? { label: trLabel(m.label) } : {} });
  }).sort((a, b) => cmp(a.interval, b.interval) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const result = Object.freeze({ format: TUNING_REFERENCE_FORMAT, id, rootHz, period, members: Object.freeze(members) });
  trKnown.add(result);
  return result;
}
function createEqualDivisionTuning(spec) {
  trRecord(spec, ["id", "rootHz", "period", "divisions"]);
  const { id, rootHz, period, divisions } = spec;
  trPeriod(period);
  if (!Number.isSafeInteger(divisions) || divisions < 1 || divisions > TUNING_REFERENCE_LIMITS.members || period.terms.length * divisions + period.terms.length > TUNING_REFERENCE_LIMITS.terms) trFail("division count or aggregate term limit exceeded.");
  return createTuningReference({ id, rootHz, period, members: Array.from({ length: divisions }, (_, k) => ({ id: "step-" + k, interval: powerIntervalValue(period, BigRational.from(BigInt(k), BigInt(divisions))) })) });
}
function createJustIntonationTuning(spec) {
  trRecord(spec, ["id", "rootHz", "period", "members"]);
  if (!Array.isArray(spec.members) || !spec.members.length || spec.members.length > TUNING_REFERENCE_LIMITS.members) trFail("member count limit or empty inventory.");
  const expressions = Array.from(spec.members, (m) => {
    trRecord(m, ["id", "ratio"], ["label"]);
    trId(m.id);
    if (!(m.ratio instanceof BigRational)) trFail("expected exact rational ratio.");
    return makeRationalExpr(m.ratio);
  });
  if (spec.period !== null) {
    if (!(spec.period instanceof BigRational)) trFail("expected exact rational period.");
    expressions.push(makeRationalExpr(spec.period));
  }
  const normalized = normalizeIntervalValues(expressions);
  return createTuningReference({ id: spec.id, rootHz: spec.rootHz, period: spec.period === null ? null : normalized[spec.members.length], members: spec.members.map((m, i) => ({ id: m.id, interval: normalized[i], ...Object.prototype.hasOwnProperty.call(m, "label") ? { label: trLabel(m.label) } : {} })) });
}
function trPosition(t, pos) {
  trRecord(pos, ["memberId", "periodIndex"]);
  const m = t.members.find((v) => v.id === pos.memberId);
  if (!m) trFail("unknown member identity.");
  const index = trIndex(pos.periodIndex);
  if (t.period === null && index !== 0n) trFail("finite inventory has no repetition.");
  const interval = index === 0n ? m.interval : composeIntervalValues(m.interval, powerIntervalValue(t.period, BigRational.from(index)));
  return { memberId: m.id, periodIndex: index, interval };
}
function evaluateTuningPositions(input, positions) {
  const t = trCheck(input);
  if (!Array.isArray(positions) || positions.length > TUNING_REFERENCE_LIMITS.positions) trFail("position count limit exceeded.");
  let comparisons = 0, terms = 0;
  const ids = /* @__PURE__ */ new Set();
  const items = Array.from(positions, (pos) => {
    const p = trPosition(t, pos), key = p.memberId + ":" + p.periodIndex;
    if (ids.has(key)) trFail("duplicate position.");
    ids.add(key);
    if ((terms += p.interval.terms.length) > TUNING_REFERENCE_LIMITS.terms) trFail("aggregate term limit exceeded.");
    return p;
  }).sort((a, b) => {
    if (++comparisons > TUNING_REFERENCE_LIMITS.comparisons) trFail("comparison work limit exceeded.");
    return compareIntervalValues(a.interval, b.interval) || (a.memberId < b.memberId ? -1 : a.memberId > b.memberId ? 1 : 0) || (a.periodIndex < b.periodIndex ? -1 : a.periodIndex > b.periodIndex ? 1 : 0);
  });
  const result = [];
  let i = 0;
  while (i < items.length) {
    const first = items[i++], interval = first.interval, relative = evaluateIntervalValueCents(interval);
    const root = hzToPitch(t.rootHz), pitch = transpose(root, relative), hz = intervalValueKey(interval) === "" ? t.rootHz : pitchToHz(pitch);
    if (relative !== 0 && (pitch === root || hz === t.rootHz)) trFail("distinct interval collapses at reference precision.");
    const previous = result[result.length - 1];
    if (previous && (!(pitch > previous.pitch) || !(hz > previous.hz))) trFail("distinct pitches collapse or reverse at numerical precision.");
    const members = [first];
    while (i < items.length && equalIntervalValues(interval, items[i].interval)) members.push(items[i++]);
    result.push(Object.freeze({ interval, pitch, hz, members: Object.freeze(members.map((m) => Object.freeze({ tuningId: t.id, ...m, pitch, hz }))) }));
  }
  return Object.freeze(result);
}
function evaluateTuningPosition(t, position) {
  return evaluateTuningPositions(t, [position])[0].members[0];
}
function evaluateTuningInventory(t, periodIndex = 0n) {
  trCheck(t);
  trIndex(periodIndex);
  return evaluateTuningPositions(t, t.members.map((m) => ({ memberId: m.id, periodIndex })));
}
function serializeTuningReference(t) {
  trCheck(t);
  const json = JSON.stringify({ format: TUNING_REFERENCE_FORMAT, id: t.id, rootHz: t.rootHz, period: t.period === null ? null : intervalValueKey(t.period), members: t.members.map((m) => ({ id: m.id, interval: intervalValueKey(m.interval), ...m.label === void 0 ? {} : { label: m.label } })) });
  if (json.length > TUNING_REFERENCE_LIMITS.text) trFail("serialization text limit exceeded.");
  parseIntervalValueKeys([...t.members.map((m) => intervalValueKey(m.interval)), ...t.period === null ? [] : [intervalValueKey(t.period)]]);
  return json;
}
function deserializeTuningReference(json) {
  if (typeof json !== "string" || json.length > TUNING_REFERENCE_LIMITS.text) trFail("serialization text limit exceeded.");
  const raw = JSON.parse(json);
  trRecord(raw, ["format", "id", "rootHz", "period", "members"]);
  if (raw.format !== TUNING_REFERENCE_FORMAT || typeof raw.rootHz !== "number" || !Array.isArray(raw.members) || !raw.members.length || raw.members.length > TUNING_REFERENCE_LIMITS.members) trFail("invalid tuning reference schema.");
  const ids = /* @__PURE__ */ new Set();
  const rows = Array.from(raw.members, (m) => {
    trRecord(m, ["id", "interval"], ["label"]);
    const id = trId(m.id);
    if (ids.has(id) || typeof m.interval !== "string") trFail("duplicate identity or invalid interval key.");
    ids.add(id);
    return { id, interval: m.interval, ...Object.prototype.hasOwnProperty.call(m, "label") ? { label: trLabel(m.label) } : {} };
  });
  if (raw.period !== null && typeof raw.period !== "string") trFail("invalid period key.");
  const keys = rows.map((r) => r.interval);
  if (raw.period !== null) keys.push(raw.period);
  const values = parseIntervalValueKeys(keys);
  return createTuningReference({ id: trId(raw.id), rootHz: raw.rootHz, period: raw.period === null ? null : values[rows.length], members: rows.map((r, i) => ({ ...r, interval: values[i] })) });
}
function isTuningReference(value) {
  return typeof value === "object" && value !== null && trKnown.has(value);
}

// src/scales/exactScale.ts
var EXACT_SCALE_LIMITS = Object.freeze({ members: 512, terms: 4096, comparisons: 8192, chainIndex: 1e6 });
var scKnown = /* @__PURE__ */ new WeakSet();
var scModes = /* @__PURE__ */ new WeakSet();
var scOne = normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
function scFail(message) {
  throw new InvariantViolationError("Exact scale: " + message);
}
function scId(id) {
  if (typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id)) scFail("invalid identity.");
  return id;
}
function scCheck(scale) {
  if (!scKnown.has(scale)) scFail("expected validated scale.");
  return scale;
}
function scPeriod(period) {
  if (period !== null && compareIntervalValues(period, scOne) <= 0) scFail("period must exceed unison.");
  return period;
}
function scCount(xs) {
  if (!Array.isArray(xs) || !xs.length || xs.length > EXACT_SCALE_LIMITS.members) scFail("member count limit or empty scale.");
}
function scRecord(obj, fields, optional = []) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj) || fields.some((k) => !Object.prototype.hasOwnProperty.call(obj, k)) || Object.keys(obj).some((k) => !fields.includes(k) && !optional.includes(k))) scFail("invalid specification fields.");
}
function scReduce(value, period) {
  intervalValueKey(value);
  return period === null ? { index: 0n, remainder: value } : reduceIntervalValueToPeriod(value, period);
}
function scSort(degrees) {
  let comparisons = 0;
  return degrees.sort((a, b) => {
    if (++comparisons > EXACT_SCALE_LIMITS.comparisons) scFail("comparison work limit exceeded.");
    return compareIntervalValues(a.interval, b.interval) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  });
}
function scStore(id, period, origin, degrees) {
  intervalValueKey(origin);
  let terms = origin.terms.length + (period?.terms.length ?? 0);
  for (const d of degrees) {
    terms += d.interval.terms.length;
    for (const p of d.provenance) {
      terms += p.source.terms.length;
      if (p.kind === "generator") terms += p.generator.terms.length + p.seed.terms.length;
      if (p.kind === "temperament") terms += p.realization.interval.terms.length;
    }
    if (terms > EXACT_SCALE_LIMITS.terms) scFail("aggregate term limit exceeded.");
  }
  const result = Object.freeze({ id, period, origin, degrees: Object.freeze([...degrees]) });
  scKnown.add(result);
  return result;
}
function scBuild(id, period, rows) {
  scId(id);
  scPeriod(period);
  scCount(rows);
  const ids = /* @__PURE__ */ new Set(), groups = /* @__PURE__ */ new Map();
  for (const row of rows) {
    const p = row.provenance;
    scId(p.id);
    if (ids.has(p.id)) scFail("duplicate source identity.");
    ids.add(p.id);
    const key = intervalValueKey(row.interval), g = groups.get(key);
    if (g) g.provenance.push(Object.freeze(p));
    else groups.set(key, { interval: row.interval, provenance: [Object.freeze(p)] });
  }
  const degrees = Array.from(groups.values(), (g) => {
    g.provenance.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    return Object.freeze({ id: g.provenance[0].id, interval: g.interval, provenance: Object.freeze(g.provenance) });
  });
  return scStore(id, period, scOne, scSort(degrees));
}
function createExactScale(spec) {
  scRecord(spec, ["id", "period", "members"]);
  scId(spec.id);
  scPeriod(spec.period);
  scCount(spec.members);
  return scBuild(spec.id, spec.period, Array.from(spec.members, (m) => {
    scRecord(m, ["id", "interval"]);
    scId(m.id);
    const r = scReduce(m.interval, spec.period);
    return { interval: r.remainder, provenance: { kind: "interval", id: m.id, source: m.interval, periodIndex: r.index } };
  }));
}
function createScaleFromTuning(id, tuning, memberIds) {
  scId(id);
  if (!isTuningReference(tuning)) scFail("expected validated tuning reference.");
  scCount(memberIds);
  return scBuild(id, tuning.period, Array.from(memberIds, (memberId) => {
    const m = tuning.members.find((x) => x.id === memberId);
    if (!m) scFail("unknown tuning member.");
    return { interval: m.interval, provenance: { kind: "tuning", id: m.id, source: m.interval, periodIndex: 0n, tuning, memberId: m.id } };
  }));
}
function scChainIndex(i) {
  const max = BigInt(EXACT_SCALE_LIMITS.chainIndex);
  if (typeof i !== "bigint" || i < -max || i > max) scFail("generator index limit exceeded.");
  return i;
}
function createGeneratorScale(spec) {
  scRecord(spec, ["id", "period", "generator", "start", "count"], ["seed"]);
  scId(spec.id);
  scPeriod(spec.period);
  intervalValueKey(spec.generator);
  const seed = spec.seed ?? scOne;
  intervalValueKey(seed);
  scChainIndex(spec.start);
  if (!Number.isSafeInteger(spec.count) || spec.count < 1 || spec.count > EXACT_SCALE_LIMITS.members) scFail("generator count limit exceeded.");
  scChainIndex(spec.start + BigInt(spec.count - 1));
  return scBuild(spec.id, spec.period, Array.from({ length: spec.count }, (_, i) => {
    const exponent = spec.start + BigInt(i), source = composeIntervalValues(seed, powerIntervalValue(spec.generator, BigRational.from(exponent))), r = scReduce(source, spec.period);
    return { interval: r.remainder, provenance: { kind: "generator", id: exponent < 0n ? "g-neg-" + -exponent : "g-" + exponent, source, periodIndex: r.index, generator: spec.generator, seed, exponent } };
  }));
}
function createScaleFromTemperament(spec) {
  scRecord(spec, ["id", "period", "tuning", "members"]);
  scId(spec.id);
  scPeriod(spec.period);
  scCount(spec.members);
  return scBuild(spec.id, spec.period, Array.from(spec.members, (m) => {
    scRecord(m, ["id", "interval"]);
    scId(m.id);
    const realization = realizeTemperamentInterval(spec.tuning, m.interval), r = scReduce(realization.interval, spec.period);
    return { interval: r.remainder, provenance: { kind: "temperament", id: m.id, source: m.interval, periodIndex: r.index, realization } };
  }));
}
function transposeExactScale(scale, interval) {
  scCheck(scale);
  return scStore(scale.id, scale.period, composeIntervalValues(scale.origin, interval), scale.degrees);
}
function exactScaleDegreeValue(scale, degreeId) {
  scCheck(scale);
  const d = scale.degrees.find((x) => x.id === degreeId);
  if (!d) scFail("unknown scale degree.");
  return composeIntervalValues(scale.origin, d.interval);
}
function createExactScaleMode(scale, rootDegreeId) {
  scCheck(scale);
  const root = scale.degrees.findIndex((d) => d.id === rootDegreeId);
  if (root < 0) scFail("unknown scale degree.");
  const base = scale.degrees[root], origin = composeIntervalValues(scale.origin, base.interval);
  const ordered = scale.period === null ? scale.degrees : [...scale.degrees.slice(root), ...scale.degrees.slice(0, root)];
  let terms = origin.terms.length;
  const degrees = ordered.map((d, i) => {
    let relative = divideIntervalValues(d.interval, base.interval);
    if (scale.period !== null && i >= scale.degrees.length - root) relative = composeIntervalValues(relative, scale.period);
    if ((terms += relative.terms.length) > EXACT_SCALE_LIMITS.terms) scFail("mode term limit exceeded.");
    return Object.freeze({ ...d, interval: relative });
  });
  const result = Object.freeze({ scale, rootDegreeId: base.id, origin, degrees: Object.freeze(degrees) });
  scModes.add(result);
  return result;
}
function rotateExactScaleMode(mode, offset) {
  if (!scModes.has(mode)) scFail("expected validated mode.");
  if (mode.scale.period === null) scFail("finite scale has no cyclic rotation.");
  if (!Number.isSafeInteger(offset) || Math.abs(offset) > EXACT_SCALE_LIMITS.chainIndex) scFail("rotation offset limit exceeded.");
  const n2 = mode.scale.degrees.length, i = mode.scale.degrees.findIndex((d) => d.id === mode.rootDegreeId), next = ((i + offset) % n2 + n2) % n2;
  return createExactScaleMode(mode.scale, mode.scale.degrees[next].id);
}
function transposeExactScaleMode(mode, interval) {
  if (!scModes.has(mode)) scFail("expected validated mode.");
  return createExactScaleMode(transposeExactScale(mode.scale, interval), mode.rootDegreeId);
}
function exactScaleSteps(input) {
  const mode = scModes.has(input), scale = mode ? input.scale : scCheck(input);
  const degrees = input.degrees, steps = [];
  let terms = 0;
  for (let i = 0; i < degrees.length; i++) {
    const wrap = i === degrees.length - 1;
    if (wrap && scale.period === null) break;
    const from = degrees[i], to = degrees[(i + 1) % degrees.length];
    let interval = divideIntervalValues(to.interval, from.interval);
    if (wrap) interval = composeIntervalValues(interval, scale.period);
    if ((terms += interval.terms.length) > EXACT_SCALE_LIMITS.terms) scFail("step term limit exceeded.");
    steps.push(Object.freeze({ fromDegreeId: from.id, toDegreeId: to.id, interval, wrap }));
  }
  return Object.freeze(steps);
}
function exactScalePeriod(input) {
  return scModes.has(input) ? input.scale.period : scCheck(input).period;
}

// src/scales/analyze/spectra.ts
var SCALE_ANALYSIS_LIMITS = Object.freeze({ pairs: 65536, terms: 262144, comparisons: 524288, equivalenceWork: 262144 });
function saFail(s) {
  throw new InvariantViolationError("Scale analysis: " + s);
}
function saGcd(a, b) {
  while (b) {
    const r = a % b;
    a = b;
    b = r;
  }
  return a;
}
function saSame(a, b) {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}
function saMinimal(keys) {
  for (let k = 1; k <= keys.length; k++) if (keys.length % k === 0 && keys.every((x, i) => x === keys[i % k])) return k;
  return keys.length;
}
function exactGenericIntervalSpectra(s) {
  const period = exactScalePeriod(s), n2 = s.degrees.length, cyclic = period !== null;
  if ((cyclic ? n2 * (n2 - 1) : n2 * (n2 - 1) / 2) > SCALE_ANALYSIS_LIMITS.pairs) saFail("pair work limit exceeded.");
  let terms = 0, comparisons = 0;
  const result = [];
  for (let d = 1; d < n2; d++) {
    const groups = /* @__PURE__ */ new Map();
    for (let i = 0; i < (cyclic ? n2 : n2 - d); i++) {
      const j = i + d;
      let interval = divideIntervalValues(s.degrees[j % n2].interval, s.degrees[i].interval);
      if (j >= n2) interval = composeIntervalValues(interval, period);
      if ((terms += interval.terms.length) > SCALE_ANALYSIS_LIMITS.terms) saFail("interval term work limit exceeded.");
      const key = intervalValueKey(interval), g = groups.get(key);
      if (g) g.starts.push(i);
      else groups.set(key, { interval, starts: [i] });
    }
    const specific = Array.from(groups.values()).sort((a, b) => {
      if (++comparisons > SCALE_ANALYSIS_LIMITS.comparisons) saFail("comparison work limit exceeded.");
      return compareIntervalValues(a.interval, b.interval);
    }).map((g) => Object.freeze({ interval: g.interval, count: g.starts.length, starts: Object.freeze(g.starts) }));
    result.push(Object.freeze({ distance: d, specific: Object.freeze(specific) }));
  }
  return Object.freeze(result);
}
function saWitness(s, spectra, wellFormed) {
  const n2 = s.degrees.length;
  if (n2 < 2) return null;
  const groups = /* @__PURE__ */ new Map();
  for (const row of spectra) for (const item of row.specific) {
    if (wellFormed && (saGcd(row.distance, n2) !== 1 || item.count < n2 - 1)) continue;
    const key = intervalValueKey(item.interval) + (wellFormed ? ":" + row.distance : "");
    let g = groups.get(key);
    if (!g) {
      g = { interval: item.interval, edges: [] };
      groups.set(key, g);
    }
    for (const i of item.starts) g.edges.push([i, (i + row.distance) % n2]);
  }
  for (const g of groups.values()) {
    if (g.edges.length < n2 - 1) continue;
    const next = new Map(g.edges), incoming = new Set(g.edges.map((e) => e[1]));
    const start = g.edges.length === n2 ? 0 : Array.from({ length: n2 }, (_, i) => i).find((i) => !incoming.has(i));
    if (start === void 0) continue;
    const order = [], seen = /* @__PURE__ */ new Set();
    let p = start;
    while (p !== void 0 && !seen.has(p) && order.length < n2) {
      seen.add(p);
      order.push(p);
      p = next.get(p);
    }
    if (order.length !== n2) continue;
    const d = (order[1] - order[0] + n2) % n2;
    return Object.freeze({ generator: g.interval, startDegreeId: s.degrees[start].id, degreeIds: Object.freeze(order.map((i) => s.degrees[i].id)), genericDistance: order.slice(1).every((j, i) => (j - order[i] + n2) % n2 === d) ? d : null });
  }
  return null;
}
function analyzeExactScale(s) {
  const period = exactScalePeriod(s), periodic = period !== null, n2 = s.degrees.length, spectra = exactGenericIntervalSpectra(s), steps = exactScaleSteps(s);
  const keys = steps.map((x) => intervalValueKey(x.interval)), adjacent = new Set(keys).size;
  let maximum = 0, total = 0, constant = true, proper = true, strict = true, previous;
  const seen = /* @__PURE__ */ new Set();
  for (const row of spectra) {
    maximum = Math.max(maximum, row.specific.length);
    total += row.specific.length;
    const minimum = row.specific[0].interval;
    if (previous !== void 0) {
      const c = compareIntervalValues(previous, minimum);
      if (c > 0) proper = false;
      if (c >= 0) strict = false;
    }
    previous = row.specific[row.specific.length - 1].interval;
    for (const v of row.specific) {
      const key = intervalValueKey(v.interval);
      if (seen.has(key)) constant = false;
      seen.add(key);
    }
  }
  const myhill = periodic ? n2 >= 2 && spectra.every((row) => row.specific.length === 2) : null;
  const mos = periodic ? n2 >= 2 && adjacent === 2 && maximum === 2 : null;
  const word = periodic ? saMinimal(keys) : null;
  const generator = periodic ? saWitness(s, spectra, false) : null, well = periodic ? saWitness(s, spectra, true) : null;
  let notation = null;
  if (adjacent === 1) notation = keys.length + "L 0s";
  else if (adjacent === 2) {
    const sizes = Array.from(new Map(steps.map((x) => [intervalValueKey(x.interval), x.interval])).values()).sort(compareIntervalValues);
    const large = intervalValueKey(sizes[1]), count = keys.filter((k) => k === large).length;
    notation = count + "L " + (keys.length - count) + "s";
  }
  const mean = BigRational.from(BigInt(total), BigInt(spectra.length || 1));
  Object.freeze(mean);
  return Object.freeze({ cardinality: n2, periodic, spectra, adjacentVariety: adjacent, maximumVariety: maximum, meanVariety: mean, isMyhill: myhill, isMos: mos, isStrictMos: myhill, isMultiMos: periodic ? mos === true && word !== null && word < n2 : null, isEqualStep: keys.length > 0 && adjacent === 1, isWellFormed: periodic ? n2 >= 2 && well !== null : null, generator, wellFormedGenerator: well, isConstantStructure: constant, isProper: proper, isStrictlyProper: strict, minimalWordLength: word, notation });
}
function saReferenceKeys(s) {
  const period = exactScalePeriod(s);
  return s.degrees.map((d) => {
    const absolute = composeIntervalValues(s.origin, d.interval);
    return intervalValueKey(period === null ? absolute : reduceIntervalValueToPeriod(absolute, period).remainder);
  }).sort();
}
function compareExactScaleGeometry(a, b) {
  const ap = exactScalePeriod(a), bp = exactScalePeriod(b), samePeriod = ap === null ? bp === null : bp !== null && equalIntervalValues(ap, bp);
  const sameOrderedValues = samePeriod && saSame(a.degrees.map((d) => intervalValueKey(d.interval)), b.degrees.map((d) => intervalValueKey(d.interval)));
  const x = exactScaleSteps(a).map((d) => intervalValueKey(d.interval)), y = exactScaleSteps(b).map((d) => intervalValueKey(d.interval)), offsets = [];
  const sameCount = a.degrees.length === b.degrees.length;
  if (samePeriod && sameCount) {
    if (ap === null) {
      if (saSame(x, y)) offsets.push(0);
    } else {
      if (x.length * x.length > SCALE_ANALYSIS_LIMITS.equivalenceWork) saFail("equivalence work limit exceeded.");
      for (let k = 0; k < x.length; k++) if (x.every((v, i) => v === y[(i + k) % y.length])) offsets.push(k);
    }
  }
  const root = (s) => "rootDegreeId" in s ? s.degrees.findIndex((d) => d.id === s.rootDegreeId) : 0;
  return Object.freeze({ samePeriod, sameOrderedValues, sameRootedShape: samePeriod && sameCount && saSame(x, y) && root(a) === root(b), sameReferenceCollection: samePeriod && sameCount && saSame(saReferenceKeys(a), saReferenceKeys(b)), transpositionEquivalent: offsets.length > 0, rotationOffsets: Object.freeze(ap === null ? [] : offsets) });
}

// src/equaldiv/common.ts
var dvOne = BigRational.from(1n);
var dvZero = BigRational.from(0n);
var dvUnison = normalizeIntervalValue(makeRationalExpr(dvOne));
var INTERVAL_DIVISION_LIMITS = Object.freeze({ divisions: TUNING_REFERENCE_LIMITS.members, coordinateBits: INTERVAL_VALUE_LIMITS.exponentBits, ratioBits: INTERVAL_VALUE_LIMITS.inputBits });
function dvFail(message) {
  throw new InvariantViolationError("Interval division: " + message);
}
function dvRecord(obj, fields) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj) || Object.keys(obj).length !== fields.length || fields.some((k) => !Object.prototype.hasOwnProperty.call(obj, k))) dvFail("invalid specification fields.");
}
function dvRat(r, bits) {
  if (!(r instanceof BigRational) || typeof r.num !== "bigint" || typeof r.den !== "bigint" || r.den <= 0n || (r.num < 0n ? -r.num : r.num).toString(2).length > bits || r.den.toString(2).length > bits) dvFail("rational size limit or invalid rational.");
  return r;
}
function dvCoordinate(t) {
  dvRat(t, INTERVAL_DIVISION_LIMITS.coordinateBits);
  if (t.cmp(dvZero) < 0 || t.cmp(dvOne) > 0) dvFail("coordinate outside closed division span.");
  return t;
}
function dvEnd(s) {
  return s.direction === "ascending" ? s.span : invertIntervalValue(s.span);
}
function dvRationalEnd(s) {
  const r = dvRat(intervalValueToRational(s.span), INTERVAL_DIVISION_LIMITS.ratioBits);
  return s.direction === "ascending" ? r : r.inv();
}
function createIntervalDivision(spec) {
  dvRecord(spec, ["family", "span", "divisions", "direction"]);
  if (spec.family !== "ED" && spec.family !== "OD" && spec.family !== "UD") dvFail("unsupported family.");
  if (spec.direction !== "ascending" && spec.direction !== "descending") dvFail("invalid direction.");
  if (!Number.isSafeInteger(spec.divisions) || spec.divisions < 1 || spec.divisions > INTERVAL_DIVISION_LIMITS.divisions) dvFail("division count limit exceeded.");
  if (compareIntervalValues(spec.span, dvUnison) <= 0) dvFail("span must exceed unison.");
  if (spec.family !== "ED") dvRationalEnd(spec);
  return Object.freeze({ family: spec.family, span: spec.span, divisions: spec.divisions, direction: spec.direction });
}
function dvRatioAt(family, end, t) {
  const r = family === "OD" ? dvOne.add(t.mul(end.sub(dvOne))) : dvOne.add(t.mul(end.inv().sub(dvOne))).inv();
  return dvRat(r, INTERVAL_DIVISION_LIMITS.ratioBits);
}
function dvAt(s, t) {
  if (s.family === "ED") return powerIntervalValue(dvEnd(s), t);
  return normalizeIntervalValue(makeRationalExpr(dvRatioAt(s.family, dvRationalEnd(s), t)));
}
function intervalAtDivisionCoordinate(spec, coordinate) {
  return dvAt(createIntervalDivision(spec), dvCoordinate(coordinate));
}
function buildIntervalDivisionPoints(spec) {
  const s = createIntervalDivision(spec), coordinates = Array.from({ length: s.divisions + 1 }, (_, k) => BigRational.from(BigInt(k), BigInt(s.divisions)));
  let values;
  if (s.family === "ED") {
    const end = dvEnd(s);
    if (end.terms.length * coordinates.length > 4096) dvFail("aggregate term limit exceeded.");
    values = coordinates.map((t) => powerIntervalValue(end, t));
  } else {
    const end = dvRationalEnd(s), family = s.family;
    values = normalizeIntervalValues(coordinates.map((t) => makeRationalExpr(dvRatioAt(family, end, t))));
  }
  return Object.freeze(coordinates.map((coordinate, index) => {
    Object.freeze(coordinate);
    return Object.freeze({ index, coordinate, interval: values[index] });
  }));
}
function dvInSpan(s, value) {
  const end = dvEnd(s), ascending = s.direction === "ascending";
  if (compareIntervalValues(value, ascending ? dvUnison : end) < 0 || compareIntervalValues(value, ascending ? end : dvUnison) > 0) dvFail("interval outside closed division span.");
}
function dvExactCoordinate(s, value) {
  dvInSpan(s, value);
  if (s.family === "ED") {
    if (value.terms.length === 0) return BigRational.from(0n);
    const end2 = dvEnd(s);
    if (value.terms.length !== end2.terms.length) return null;
    const first = value.terms[0], p = end2.terms[0];
    if (first.prime !== p.prime) return null;
    const t = first.exponent.div(p.exponent);
    for (let i = 0; i < end2.terms.length; i++) {
      const a = value.terms[i], b = end2.terms[i];
      if (a.prime !== b.prime || !a.exponent.eq(b.exponent.mul(t))) return null;
    }
    return dvCoordinate(t);
  }
  if (value.terms.some((t) => t.exponent.den !== 1n)) return null;
  const r = dvRat(intervalValueToRational(value), INTERVAL_DIVISION_LIMITS.ratioBits), end = dvRationalEnd(s);
  return dvCoordinate(s.family === "OD" ? r.sub(dvOne).div(end.sub(dvOne)) : r.inv().sub(dvOne).div(end.inv().sub(dvOne)));
}
function exactDivisionCoordinate(spec, value) {
  const t = dvExactCoordinate(createIntervalDivision(spec), value);
  if (t !== null) Object.freeze(t);
  return t;
}
function approximateDivisionCoordinate(spec, value) {
  const s = createIntervalDivision(spec);
  dvInSpan(s, value);
  if (equalIntervalValues(value, dvUnison)) return 0;
  if (equalIntervalValues(value, dvEnd(s))) return 1;
  const a = evaluateIntervalValueCents(value) / 1200 * Math.LN2, b = evaluateIntervalValueCents(dvEnd(s)) / 1200 * Math.LN2;
  const t = s.family === "ED" ? a / b : s.family === "OD" ? Math.expm1(a) / Math.expm1(b) : Math.expm1(-a) / Math.expm1(-b);
  if (!Number.isFinite(t) || !(t > 0 && t < 1)) dvFail("numerical coordinate outside interior precision.");
  return t;
}
function mapIntervalDivisionCoordinate(source, target, value) {
  const a = createIntervalDivision(source), b = createIntervalDivision(target), t = dvExactCoordinate(a, value);
  return t === null ? null : dvAt(b, t);
}
function dualIntervalDivision(spec) {
  const s = createIntervalDivision(spec);
  return createIntervalDivision({ ...s, family: s.family === "OD" ? "UD" : s.family === "UD" ? "OD" : "ED" });
}
function reflectIntervalDivisionValue(spec, value) {
  const s = createIntervalDivision(spec);
  dvInSpan(s, value);
  return divideIntervalValues(dvEnd(s), value);
}
function refineIntervalDivision(spec, factor) {
  const s = createIntervalDivision(spec);
  if (!Number.isSafeInteger(factor) || factor < 1 || factor > Math.floor(INTERVAL_DIVISION_LIMITS.divisions / s.divisions)) dvFail("refinement count limit exceeded.");
  return createIntervalDivision({ ...s, divisions: s.divisions * factor });
}
function createIntervalDivisionTuning(spec) {
  dvRecord(spec, ["id", "rootHz", "division", "repetition"]);
  if (spec.repetition !== "finite" && spec.repetition !== "periodic") dvFail("invalid repetition policy.");
  const s = createIntervalDivision(spec.division), periodic = spec.repetition === "periodic";
  if (!periodic && s.divisions + 1 > TUNING_REFERENCE_LIMITS.members) dvFail("finite member count limit exceeded.");
  const points = buildIntervalDivisionPoints(s);
  const members = (periodic ? points.slice(0, -1) : points).map((p) => ({
    id: "step-" + p.index,
    interval: periodic && s.direction === "descending" && p.index !== 0 ? composeIntervalValues(p.interval, s.span) : p.interval
  }));
  const tuning = createTuningReference({ id: spec.id, rootHz: spec.rootHz, period: periodic ? s.span : null, members });
  divisionsByTuning.set(tuning, Object.freeze({ division: s, repetition: spec.repetition }));
  return tuning;
}
function dvRationalTuning(spec, family) {
  dvRecord(spec, ["id", "rootHz", "span", "divisions", "direction", "repetition"]);
  const span = normalizeIntervalValue(makeRationalExpr(dvRat(spec.span, INTERVAL_DIVISION_LIMITS.ratioBits)));
  return createIntervalDivisionTuning({ id: spec.id, rootHz: spec.rootHz, repetition: spec.repetition, division: { family, span, divisions: spec.divisions, direction: spec.direction } });
}
function createOtonalDivisionTuning(spec) {
  return dvRationalTuning(spec, "OD");
}
function createUtonalDivisionTuning(spec) {
  return dvRationalTuning(spec, "UD");
}
var divisionsByTuning = /* @__PURE__ */ new WeakMap();
function divisionConstruction(tuning) {
  return divisionsByTuning.get(tuning);
}

// src/export/scl.ts
function exportScl(map, { description = "XenCore scale" } = {}) {
  const title = description.replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ").trim().replace(/^!+/, "").trim();
  const rows = map.intervals.map((v) => {
    if (v.terms.every((t) => t.exponent.den === 1n)) {
      const r = intervalValueToRational(v);
      if (r.num <= 2147483647n && r.den <= 2147483647n) return r.toFractionString();
    }
    const c = evaluateIntervalValueCents(v).toFixed(10);
    if (!(Number(c) > 0))
      throw new InvariantViolationError("Scala precision would collapse a degree.");
    return c;
  });
  if (new Set(rows).size !== rows.length)
    throw new InvariantViolationError("Scala precision would merge degrees.");
  return ["! XenCore", title || "XenCore scale", String(rows.length), "!", ...rows, ""].join("\n");
}

// src/export/kbm.ts
function exportKbm(map) {
  const n2 = map.intervals.length;
  return [
    "! XenCore linear keyboard mapping",
    n2,
    0,
    127,
    map.rootKey,
    map.rootKey,
    map.rootHz,
    n2,
    "!",
    ...map.intervals.map((_, i) => i),
    ""
  ].join("\n");
}

// src/export/tun.ts
function exportTun(map) {
  const notes = (digits) => map.midiCents.map((c, i) => "note " + i + " = " + c.toFixed(digits));
  return [
    "[Scale Begin]",
    'Format = "AnaMark-TUN"',
    "FormatVersion = 200",
    'FormatSpecs = "http://www.mark-henning.de/eternity/tuningspecs.html"',
    "",
    "[Tuning]",
    ...notes(0),
    "",
    "[Exact Tuning]",
    "BaseFreq = 8.175798915643707",
    ...notes(10),
    "",
    "[Scale End]",
    ""
  ].join("\r\n");
}

// src/tuning/collection.ts
var PITCH_REFERENCE_COLLECTION_LIMITS = Object.freeze({ references: 32, members: 4096, terms: 16384, index: 1e6, positions: 4096 });
var PITCH_REFERENCE_COLLECTION_FORMAT = "xen-pitch-reference-collection-v1";
var pcReferences = /* @__PURE__ */ new WeakSet();
var pcCollections = /* @__PURE__ */ new WeakSet();
var pcOne = normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
function pcFail(message) {
  throw new InvariantViolationError("Pitch reference collection: " + message);
}
function pcId(id) {
  if (typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id)) pcFail("invalid identity.");
  return id;
}
function pcRecord(o, keys) {
  if (!o || typeof o !== "object" || Array.isArray(o) || Object.keys(o).length !== keys.length || keys.some((k) => !Object.prototype.hasOwnProperty.call(o, k))) pcFail("invalid qualified identity fields.");
}
function pcIndex(i) {
  const max = BigInt(PITCH_REFERENCE_COLLECTION_LIMITS.index);
  if (typeof i !== "bigint" || i < -max || i > max) pcFail("period index limit exceeded.");
  return i;
}
function pcRoot(hz) {
  if (!Number.isFinite(hz) || hz <= 0) pcFail("reference frequency must be finite and positive.");
  return hz;
}
function pcCheckRef(r) {
  if (!pcReferences.has(r)) pcFail("expected validated pitch reference.");
  return r;
}
function pcCheckCollection(c) {
  if (!pcCollections.has(c)) pcFail("expected validated pitch reference collection.");
  return c;
}
function pcStore(r) {
  pcId(r.id);
  pcRoot(r.rootHz);
  intervalValueKey(r.origin);
  const result = Object.freeze({ ...r, source: Object.freeze(r.source), members: Object.freeze(r.members.map((m) => Object.freeze(m))) });
  pcReferences.add(result);
  return result;
}
function createTuningPitchReference(id, tuning, origin = pcOne) {
  if (!isTuningReference(tuning)) pcFail("expected validated tuning reference.");
  return pcStore({ id, rootHz: tuning.rootHz, origin, period: tuning.period, members: tuning.members, source: { kind: "tuning", tuning } });
}
function createScalePitchReference(id, scale, rootHz) {
  const period = exactScalePeriod(scale);
  const members = scale.degrees.flatMap((d) => d.provenance.map((p) => ({ id: p.id, interval: d.interval, acousticDegreeId: d.id, provenance: p })));
  return pcStore({ id, rootHz, origin: scale.origin, period, members, source: { kind: "scale", scale } });
}
function createPitchReferenceCollection(references = []) {
  if (!Array.isArray(references) || references.length > PITCH_REFERENCE_COLLECTION_LIMITS.references) pcFail("reference count limit exceeded.");
  const ids = /* @__PURE__ */ new Set();
  let members = 0, terms = 0;
  const refs = Array.from(references, (r) => {
    pcCheckRef(r);
    if (ids.has(r.id)) pcFail("duplicate reference identity.");
    ids.add(r.id);
    members += r.members.length;
    terms += r.origin.terms.length + (r.period?.terms.length ?? 0);
    for (const m of r.members) terms += m.interval.terms.length;
    if (members > PITCH_REFERENCE_COLLECTION_LIMITS.members || terms > PITCH_REFERENCE_COLLECTION_LIMITS.terms) pcFail("aggregate inventory limit exceeded.");
    return r;
  });
  const c = Object.freeze({ format: PITCH_REFERENCE_COLLECTION_FORMAT, references: Object.freeze(refs) });
  pcCollections.add(c);
  return c;
}
function isPitchReferenceCollection(value) {
  return typeof value === "object" && value !== null && pcCollections.has(value);
}
function withPitchReference(c, r) {
  pcCheckCollection(c);
  pcCheckRef(r);
  const old = c.references.find((x) => x.id === r.id);
  if (old === r) return c;
  return createPitchReferenceCollection(old ? c.references.map((x) => x.id === r.id ? r : x) : [...c.references, r]);
}
function removePitchReference(c, id) {
  pcCheckCollection(c);
  pcId(id);
  if (!c.references.some((r) => r.id === id)) pcFail("unknown reference identity.");
  return createPitchReferenceCollection(c.references.filter((r) => r.id !== id));
}
function qualifiedPitchMemberKey(member) {
  pcRecord(member, ["referenceId", "memberId"]);
  return pcId(member.referenceId) + ":" + pcId(member.memberId);
}
function qualifiedPitchPositionKey(position) {
  pcRecord(position, ["referenceId", "memberId", "periodIndex"]);
  return qualifiedPitchMemberKey({ referenceId: position.referenceId, memberId: position.memberId }) + ":" + pcIndex(position.periodIndex);
}
function pcFind(c, position) {
  const reference = c.references.find((r) => r.id === position.referenceId);
  if (!reference) pcFail("unknown reference identity.");
  const member = reference.members.find((m) => m.id === position.memberId);
  if (!member) pcFail("unknown member identity.");
  return Object.freeze({ referenceId: reference.id, memberId: member.id, reference, member });
}
function selectPitchReferenceMembers(c, selection = "all") {
  pcCheckCollection(c);
  if (selection === "none") return Object.freeze([]);
  const keys = /* @__PURE__ */ new Set();
  if (selection !== "all") {
    if (!Array.isArray(selection) || selection.length > PITCH_REFERENCE_COLLECTION_LIMITS.members) pcFail("invalid selection or selection limit exceeded.");
    for (const s of selection) {
      const key = qualifiedPitchMemberKey(s);
      if (keys.has(key)) pcFail("duplicate selected member.");
      pcFind(c, s);
      keys.add(key);
    }
  }
  const out = [];
  for (const reference of c.references) for (const member of reference.members) {
    if (selection !== "all" && !keys.has(reference.id + ":" + member.id)) continue;
    out.push(Object.freeze({ referenceId: reference.id, memberId: member.id, reference, member }));
  }
  return Object.freeze(out);
}
function resolvePitchReferencePosition(c, position) {
  pcCheckCollection(c);
  qualifiedPitchPositionKey(position);
  const found = pcFind(c, position), r = found.reference, k = position.periodIndex;
  if (r.period === null && k !== 0n) pcFail("finite reference has no repetition.");
  const relative = k === 0n ? found.member.interval : composeIntervalValues(found.member.interval, powerIntervalValue(r.period, BigRational.from(k)));
  return Object.freeze({ ...found, periodIndex: k, rootHz: r.rootHz, interval: composeIntervalValues(r.origin, relative) });
}
function comparePitchReferenceValue(c, a, b) {
  const x = resolvePitchReferencePosition(c, a), y = resolvePitchReferencePosition(c, b);
  return x.rootHz === y.rootHz ? equalIntervalValues(x.interval, y.interval) : null;
}
function resolvePitchReferencePositions(c, positions) {
  pcCheckCollection(c);
  if (!Array.isArray(positions) || positions.length > PITCH_REFERENCE_COLLECTION_LIMITS.positions) pcFail("position count limit exceeded.");
  const keys = /* @__PURE__ */ new Set();
  let terms = 0;
  return Object.freeze(Array.from(positions, (p) => {
    const key = qualifiedPitchPositionKey(p);
    if (keys.has(key)) pcFail("duplicate qualified position.");
    keys.add(key);
    const out = resolvePitchReferencePosition(c, p);
    if ((terms += out.interval.terms.length) > PITCH_REFERENCE_COLLECTION_LIMITS.terms) pcFail("aggregate position term limit exceeded.");
    return out;
  }));
}

// src/export/keyboard.ts
function midiByte(n2) {
  if (!Number.isSafeInteger(n2) || n2 < 0 || n2 > 127)
    throw new InvariantViolationError("Expected a MIDI value from 0 to 127.");
  return n2;
}
function mapKeyboard(ref, rootKey = 60) {
  createPitchReferenceCollection([ref]);
  midiByte(rootKey);
  if (!ref.period) throw new InvariantViolationError("Keyboard export requires a periodic scale.");
  const degrees = ref.members.map((x) => x.interval).sort(compareIntervalValues).filter((x, i, a) => !i || compareIntervalValues(a[i - 1], x) !== 0);
  const first = degrees[0], rootHz = ref.rootHz * evaluateIntervalValueRatio(composeIntervalValues(ref.origin, first));
  if (!Number.isFinite(rootHz) || rootHz <= 0)
    throw new InvariantViolationError("Invalid root frequency.");
  const offsets = degrees.map((v) => divideIntervalValues(v, first)), n2 = offsets.length;
  const cents = offsets.map(evaluateIntervalValueCents), span = evaluateIntervalValueCents(ref.period);
  const base = 6900 + 1200 * (Math.log2(rootHz) - Math.log2(440));
  const midiCents = Array.from({ length: 128 }, (_, i) => {
    const k = i - rootKey, q2 = Math.floor(k / n2);
    return base + q2 * span + cents[k - q2 * n2];
  });
  if (midiCents.some((c, i) => !Number.isFinite(c) || i > 0 && c <= midiCents[i - 1]))
    throw new InvariantViolationError("Keyboard loses pitch resolution.");
  return Object.freeze({
    rootKey,
    rootHz,
    intervals: Object.freeze([...offsets.slice(1), ref.period]),
    midiCents: Object.freeze(midiCents)
  });
}

// src/export/mts.ts
function exportMts(map, { device = 127, program = 0, name = "XenCore", outOfRange = "reject" } = {}) {
  const bytes = [240, 126, midiByte(device), 8, 1, midiByte(program)];
  for (const char of name.replace(/[^ -~]/g, "?").slice(0, 16).padEnd(16))
    bytes.push(char.charCodeAt(0));
  const unchanged = [];
  if (map.midiCents.length !== 128) throw new InvariantViolationError("Expected 128 MIDI notes.");
  map.midiCents.forEach((c, key) => {
    const code = Math.round(c * 16384 / 100);
    if (!Number.isSafeInteger(code) || code < 0 || code >= 2097151) {
      if (outOfRange !== "unchanged")
        throw new InvariantViolationError("Pitch outside MIDI tuning range at key " + key);
      unchanged.push(key);
      bytes.push(127, 127, 127);
    } else bytes.push(code >> 14, code >> 7 & 127, code & 127);
  });
  bytes.push(bytes.slice(1).reduce((a, x) => a ^ x, 0) & 127, 247);
  return { bytes: Uint8Array.from(bytes), unchanged };
}

// src/scales/pattern/mos.ts
var MOS_LIMITS = Object.freeze({ degrees: 256, rotation: 1e6, weightBits: 128 });
var mosKnown = /* @__PURE__ */ new WeakSet();
var mosOne = normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
function mosFail(message) {
  throw new InvariantViolationError("MOS: " + message);
}
function mosGcd(a, b) {
  while (b) {
    const r = a % b;
    a = b;
    b = r;
  }
  return a;
}
function mosCheck(p) {
  if (!mosKnown.has(p)) mosFail("expected validated pattern.");
  return p;
}
function mosCounts(a, b) {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 1 || b < 1 || a + b > MOS_LIMITS.degrees) mosFail("positive integer counts and degree limit required.");
}
function mosStore(degrees, a, b) {
  const repetitions = mosGcd(a, b), p = Object.freeze({ largeCount: a, smallCount: b, repetitions, primitiveLength: (a + b) / repetitions, degrees: Object.freeze([...degrees]), notation: a + "L " + b + "s" });
  mosKnown.add(p);
  return p;
}
function createMosPattern(largeCount, smallCount) {
  mosCounts(largeCount, smallCount);
  const n2 = largeCount + smallCount;
  return mosStore(Array.from({ length: n2 }, (_, i) => Object.freeze({ id: "d-" + i, outgoing: Math.ceil((i + 1) * largeCount / n2) > Math.ceil(i * largeCount / n2) ? "L" : "s" })), largeCount, smallCount);
}
function parseMosPattern(word) {
  if (typeof word !== "string" || word.length > MOS_LIMITS.degrees || !/^[Ls]+$/.test(word)) mosFail("expected compact L/s word.");
  const a = Array.from(word).filter((x) => x === "L").length, n2 = word.length;
  mosCounts(a, n2 - a);
  for (let d = 1; d < n2; d++) {
    let count = 0;
    for (let i = 0; i < d; i++) if (word[i] === "L") count++;
    let lo = count, hi = count;
    for (let i = 1; i < n2; i++) {
      count += Number(word[(i + d - 1) % n2] === "L") - Number(word[i - 1] === "L");
      lo = Math.min(lo, count);
      hi = Math.max(hi, count);
      if (hi - lo > 1) mosFail("word is not cyclically balanced.");
    }
  }
  return mosStore(Array.from(word, (outgoing, i) => Object.freeze({ id: "d-" + i, outgoing })), a, n2 - a);
}
function rotateMosPattern(pattern, offset) {
  const p = mosCheck(pattern), n2 = p.degrees.length;
  if (!Number.isSafeInteger(offset) || Math.abs(offset) > MOS_LIMITS.rotation) mosFail("rotation limit exceeded.");
  const k = (offset % n2 + n2) % n2;
  return mosStore([...p.degrees.slice(k), ...p.degrees.slice(0, k)], p.largeCount, p.smallCount);
}
function recoverMosGenerators(pattern) {
  const p = mosCheck(pattern), m = p.primitiveLength, word = p.degrees.slice(0, m), result = [];
  for (let d = 1; d < m; d++) {
    if (mosGcd(d, m) !== 1) continue;
    let count = word.slice(0, d).filter((x) => x.outgoing === "L").length;
    const counts = word.map((x, i) => {
      const current = count;
      count += Number(word[(i + d) % m].outgoing === "L") - Number(x.outgoing === "L");
      return current;
    });
    for (const a of new Set(counts)) {
      if (counts.filter((x) => x === a).length !== m - 1) continue;
      const exceptional = counts.findIndex((x) => x !== a), start = (exceptional + d) % m;
      const indices = Array.from({ length: m }, (_, i) => (start + i * d) % m);
      if (indices.slice(0, -1).some((i) => counts[i] !== a)) mosFail("invalid generator witness.");
      result.push(Object.freeze({ genericDistance: d, largeSteps: a, smallSteps: d - a, startDegreeId: word[start].id, degreeIds: Object.freeze(indices.map((i) => word[i].id)) }));
    }
  }
  return Object.freeze(result);
}
function mosPow(v, n2) {
  return powerIntervalValue(v, BigRational.from(BigInt(n2)));
}
function realizeMosSteps(pattern, id, large, small) {
  const p = mosCheck(pattern);
  if (compareIntervalValues(small, mosOne) < 0 || compareIntervalValues(large, small) < 0 || compareIntervalValues(large, mosOne) <= 0) mosFail("require L >= s >= unison and L > unison.");
  const period = composeIntervalValues(mosPow(large, p.largeCount), mosPow(small, p.smallCount));
  const primitivePeriod = powerIntervalValue(period, BigRational.from(1n, BigInt(p.repetitions)));
  let position = mosOne;
  const members = p.degrees.map((d) => {
    const value = position;
    position = composeIntervalValues(position, d.outgoing === "L" ? large : small);
    return { id: d.id, interval: value };
  });
  if (!equalIntervalValues(position, period)) mosFail("period closure failure.");
  const scale = createExactScale({ id, period, members });
  constructions.set(scale.degrees[0], Object.freeze({ pattern: p, large, small }));
  const bySource = /* @__PURE__ */ new Map();
  for (const d of scale.degrees) for (const q2 of d.provenance) bySource.set(q2.id, { id: d.id, periodIndex: q2.periodIndex });
  const nominalDegrees = members.map((d) => {
    const target = bySource.get(d.id);
    if (!target) mosFail("missing nominal identity.");
    return Object.freeze({ ...d, acousticDegreeId: target.id, periodIndex: target.periodIndex });
  });
  const generators = recoverMosGenerators(p).map((nominal) => Object.freeze({ nominal, interval: composeIntervalValues(mosPow(large, nominal.largeSteps), mosPow(small, nominal.smallSteps)) }));
  const form = equalIntervalValues(small, mosOne) ? "collapsed" : equalIntervalValues(large, small) ? "equalized" : "distinct";
  return Object.freeze({ pattern: p, period, primitivePeriod, large, small, form, nominalDegrees: Object.freeze(nominalDegrees), scale, generators: Object.freeze(generators) });
}
function realizeMosWeights(pattern, id, period, largeWeight, smallWeight) {
  const p = mosCheck(pattern);
  for (const w of [largeWeight, smallWeight]) if (!(w instanceof BigRational) || typeof w.num !== "bigint" || typeof w.den !== "bigint" || w.den <= 0n || (w.num < 0n ? -w.num : w.num).toString(2).length > MOS_LIMITS.weightBits || w.den.toString(2).length > MOS_LIMITS.weightBits) mosFail("invalid or oversized rational weight.");
  if (smallWeight.num < 0n || largeWeight.num <= 0n || largeWeight.cmp(smallWeight) < 0) mosFail("require large weight >= small weight >= 0 and positive large weight.");
  if (compareIntervalValues(period, mosOne) <= 0) mosFail("period must exceed unison.");
  const total = largeWeight.mul(BigRational.from(BigInt(p.largeCount))).add(smallWeight.mul(BigRational.from(BigInt(p.smallCount))));
  const r = realizeMosSteps(p, id, powerIntervalValue(period, largeWeight.div(total)), powerIntervalValue(period, smallWeight.div(total)));
  if (!equalIntervalValues(r.period, period)) mosFail("requested period closure failure.");
  constructions.set(r.scale.degrees[0], Object.freeze({ pattern: p, large: r.large, small: r.small, weights: Object.freeze([largeWeight.toFractionString(), smallWeight.toFractionString()]) }));
  return r;
}
function realizeMosHardness(pattern, id, period, hardness) {
  return realizeMosWeights(pattern, id, period, hardness, BigRational.from(1n));
}
var constructions = /* @__PURE__ */ new WeakMap();
function mosConstruction(s) {
  return constructions.get(s.degrees[0]);
}
function createMosSelection(id, tuning, memberIds, pattern, largeWeight, smallWeight) {
  if (!tuning.period) mosFail("a MOS selection requires a periodic tuning.");
  const s = createScaleFromTuning(id, tuning, memberIds);
  const r = realizeMosWeights(pattern, id, tuning.period, largeWeight, smallWeight);
  if (r.form !== "distinct" || memberIds.length !== r.scale.degrees.length || s.degrees.length !== memberIds.length || s.degrees.some((d, i) => !equalIntervalValues(d.interval, r.scale.degrees[i].interval)))
    mosFail("selection differs from the nominal MOS.");
  constructions.set(s.degrees[0], mosConstruction(r.scale));
  return s;
}

// src/tuning/projection.ts
var PITCH_PROJECTION_LIMITS = Object.freeze({ guides: 4096, members: 16384, evaluations: 131072, terms: 524288, comparisons: 524288, corrections: 8 });
var ppMaxIndex = PITCH_REFERENCE_COLLECTION_LIMITS.index;
function ppFail(message) {
  throw new InvariantViolationError("Pitch projection: " + message);
}
function ppFinite(x) {
  if (!Number.isFinite(x)) ppFail("pitch must be finite.");
  return x;
}
function ppLimit(x, max) {
  if (!Number.isSafeInteger(x) || x < 1 || x > max) ppFail("invalid query limit.");
  return x;
}
function ppOptions(o, snap) {
  if (!o || typeof o !== "object" || Array.isArray(o) || Object.keys(o).some((k) => !["selection", "maxGuides", "maxMembers", ...snap ? ["direction", "tie", "minPitch", "maxPitch"] : []].includes(k))) ppFail("invalid query options.");
  return { selection: o.selection ?? "all", maxGuides: ppLimit(o.maxGuides ?? PITCH_PROJECTION_LIMITS.guides, PITCH_PROJECTION_LIMITS.guides), maxMembers: ppLimit(o.maxMembers ?? PITCH_PROJECTION_LIMITS.members, PITCH_PROJECTION_LIMITS.members) };
}
function ppBudget() {
  return { evaluations: 0, terms: 0, comparisons: 0 };
}
function ppCharge(b, v) {
  if (++b.evaluations > PITCH_PROJECTION_LIMITS.evaluations || (b.terms += v.terms.length) > PITCH_PROJECTION_LIMITS.terms) ppFail("evaluation work limit exceeded.");
}
function ppCompare(b) {
  if (++b.comparisons > PITCH_PROJECTION_LIMITS.comparisons) ppFail("comparison work limit exceeded.");
}
function ppSeries(c, selection, b) {
  const periods = /* @__PURE__ */ new Map();
  return selectPitchReferenceMembers(c, selection).map((selected) => {
    const r = selected.reference, base = composeIntervalValues(r.origin, selected.member.interval), rootPitch = hzToPitch(r.rootHz);
    ppCharge(b, base);
    const basePitch = ppFinite(rootPitch + evaluateIntervalValueCents(base));
    let periodCents = periods.get(r);
    if (periodCents === void 0) {
      periodCents = r.period === null ? null : evaluateIntervalValueCents(r.period);
      if (periodCents !== null && !(periodCents > 0)) ppFail("period loses numerical precision.");
      periods.set(r, periodCents);
    }
    return { selected, base, basePitch, rootPitch, periodCents, cache: /* @__PURE__ */ new Map() };
  });
}
function ppAt(s, k, b) {
  const old = s.cache.get(k);
  if (old) return old;
  const r = s.selected.reference;
  if (!Number.isSafeInteger(k) || Math.abs(k) > ppMaxIndex || r.period === null && k !== 0) ppFail("period index limit exceeded.");
  const interval = k === 0 ? s.base : composeIntervalValues(s.base, powerIntervalValue(r.period, BigRational.from(BigInt(k))));
  ppCharge(b, interval);
  const relative = evaluateIntervalValueCents(interval), pitch = ppFinite(s.rootPitch + relative);
  if (interval.terms.length && pitch === s.rootPitch) ppFail("distinct interval collapses at reference precision.");
  const point = { pitch, position: Object.freeze({ ...s.selected, rootHz: r.rootHz, periodIndex: BigInt(k), interval }) };
  s.cache.set(k, point);
  return point;
}
function ppPair(a, z) {
  if (!(a.pitch < z.pitch)) ppFail("distinct periodic pitches collapse or reverse at numerical precision.");
}
function ppBracket(s, target, b) {
  if (s.periodCents === null) ppFail("cannot bracket finite member.");
  let k = Math.max(-ppMaxIndex, Math.min(ppMaxIndex, Math.floor((target - s.basePitch) / s.periodCents)));
  for (let attempt = 0; attempt <= PITCH_PROJECTION_LIMITS.corrections; attempt++) {
    const cur = ppAt(s, k, b);
    if (cur.pitch >= target) {
      if (k === -ppMaxIndex) {
        ppPair(cur, ppAt(s, k + 1, b));
        return k;
      }
      const prev = ppAt(s, k - 1, b);
      ppPair(prev, cur);
      if (prev.pitch < target) {
        if (k < ppMaxIndex) ppPair(cur, ppAt(s, k + 1, b));
        return k;
      }
      k--;
    } else {
      if (k === ppMaxIndex) {
        ppPair(ppAt(s, k - 1, b), cur);
        return k + 1;
      }
      const next = ppAt(s, k + 1, b);
      ppPair(cur, next);
      if (next.pitch >= target) {
        if (k + 1 < ppMaxIndex) ppPair(next, ppAt(s, k + 2, b));
        return k + 1;
      }
      k++;
    }
  }
  ppFail("period bracket correction exceeds numerical precision limit.");
}
function ppGroups(points, maxGuides, b) {
  points.sort((a, z) => {
    ppCompare(b);
    return a.pitch - z.pitch;
  });
  const groups = [];
  const previousByRoot = /* @__PURE__ */ new Map();
  let i = 0;
  while (i < points.length) {
    const first = points[i], pitch = first.pitch, hz = pitchToHz(pitch);
    const previous = groups[groups.length - 1];
    if (previous && !(hz > previous.hz)) ppFail("distinct guide frequencies collapse or reverse at numerical precision.");
    const members = [], exact = /* @__PURE__ */ new Map();
    while (i < points.length && points[i].pitch === pitch) {
      const point = points[i++], p = point.position, last = previousByRoot.get(p.rootHz);
      if (last) {
        ppCompare(b);
        const cmp = compareIntervalValues(last.position.interval, p.interval);
        if (last.pitch === pitch ? cmp !== 0 : cmp >= 0) ppFail("distinct exact pitches collapse or reverse at numerical precision.");
      }
      previousByRoot.set(p.rootHz, point);
      const key = p.rootHz + ":" + intervalValueKey(p.interval);
      let group = exact.get(key);
      if (!group) {
        group = { rootHz: p.rootHz, interval: p.interval, members: [] };
        exact.set(key, group);
      }
      group.members.push(p);
      members.push(p);
    }
    if (groups.length >= maxGuides) ppFail("guide count limit exceeded.");
    const nearCollision = !!previous && pitch - previous.pitch <= 8 * Number.EPSILON * Math.max(1, Math.abs(pitch), Math.abs(previous.pitch));
    if (nearCollision) previous.nearCollision = true;
    groups.push({ pitch, hz, members, exactGroups: Array.from(exact.values(), (g) => Object.freeze({ ...g, members: Object.freeze(g.members) })), coincidence: members.length === 1 ? "single" : exact.size === 1 ? "exact" : "numeric", nearCollision });
  }
  return Object.freeze(groups.map((g) => Object.freeze({ ...g, members: Object.freeze(g.members), exactGroups: Object.freeze(g.exactGroups) })));
}
function projectPitchReferenceGuides(c, minPitch, maxPitch, options = {}) {
  ppFinite(minPitch);
  ppFinite(maxPitch);
  if (minPitch > maxPitch) ppFail("invalid pitch range.");
  const o = ppOptions(options, false), b = ppBudget(), series = ppSeries(c, o.selection, b);
  const spans = [];
  let count = 0;
  for (const s of series) {
    let lo = 0, hi = 0;
    if (s.periodCents === null) {
      const p = ppAt(s, 0, b).pitch;
      if (p < minPitch || p > maxPitch) continue;
    } else {
      lo = ppBracket(s, minPitch, b);
      if (lo > ppMaxIndex) continue;
      const end = ppBracket(s, maxPitch, b);
      hi = end > ppMaxIndex ? ppMaxIndex : ppAt(s, end, b).pitch === maxPitch ? end : end - 1;
      if (hi < lo) continue;
    }
    if ((count += hi - lo + 1) > o.maxMembers) ppFail("qualified member count limit exceeded.");
    spans.push({ s, lo, hi });
  }
  const points = [];
  for (const { s, lo, hi } of spans) {
    let previous;
    for (let k = lo; k <= hi; k++) {
      const p = ppAt(s, k, b);
      if (previous) ppPair(previous, p);
      if (p.pitch < minPitch || p.pitch > maxPitch) ppFail("range projection loses numerical precision.");
      points.push(p);
      previous = p;
    }
  }
  return ppGroups(points, o.maxGuides, b);
}
function snapPitchReference(c, pitch, options = {}) {
  ppFinite(pitch);
  const o = ppOptions(options, true), direction = options.direction ?? "nearest", tie = options.tie ?? "higher";
  if (!["nearest", "lower", "higher"].includes(direction) || !["higher", "lower"].includes(tie)) ppFail("invalid snap direction or tie policy.");
  const min = options.minPitch === void 0 ? -Infinity : ppFinite(options.minPitch), max = options.maxPitch === void 0 ? Infinity : ppFinite(options.maxPitch);
  if (min > max) ppFail("invalid snap range.");
  const b = ppBudget(), series = ppSeries(c, o.selection, b);
  if (direction === "lower" && pitch < min || direction === "higher" && pitch > max) return null;
  const target = Math.max(min, Math.min(max, pitch)), points = [];
  for (const s of series) {
    const k = s.periodCents === null ? 0 : ppBracket(s, target, b);
    const indices = s.periodCents === null ? [0] : [k - 1, k].filter((i) => i >= -ppMaxIndex && i <= ppMaxIndex);
    for (const index of indices) {
      const p = ppAt(s, index, b);
      if (p.pitch < min || p.pitch > max || direction === "lower" && p.pitch > pitch || direction === "higher" && p.pitch < pitch) continue;
      if (points.length >= o.maxMembers) ppFail("qualified member count limit exceeded.");
      points.push(p);
    }
  }
  const groups = ppGroups(points, o.maxGuides, b);
  let low, high;
  for (const g of groups) {
    if (g.pitch <= pitch) low = g;
    if (high === void 0 && g.pitch >= pitch) high = g;
  }
  if (direction === "lower") return low ?? null;
  if (direction === "higher") return high ?? null;
  if (!low) return high ?? null;
  if (!high) return low;
  const dl = pitch - low.pitch, dh = high.pitch - pitch;
  return dl < dh || dl === dh && tie === "lower" ? low : high;
}

// src/tuning/identity.ts
var piContexts = /* @__PURE__ */ new WeakSet();
var piIdentities = /* @__PURE__ */ new WeakSet();
var PITCH_IDENTITY_LIMITS = Object.freeze({ roots: 64, offsets: 4096 });
function piFail(message) {
  throw new InvariantViolationError("Pitch identity: " + message);
}
function piId(id) {
  if (typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id)) piFail("invalid ID.");
  return id;
}
function piHz(hz) {
  if (!Number.isFinite(hz) || hz <= 0) piFail("invalid root frequency.");
  return hz;
}
function createPitchIdentityContext(roots, collection, bindings) {
  if (!isPitchReferenceCollection(collection) || !Array.isArray(roots) || roots.length > PITCH_IDENTITY_LIMITS.roots || !Array.isArray(bindings) || bindings.length !== collection.references.length) piFail("invalid context or limits.");
  const ids = /* @__PURE__ */ new Map();
  const rs = Array.from(roots, (r) => {
    piId(r.id);
    piHz(r.hz);
    if (ids.has(r.id)) piFail("duplicate root ID.");
    ids.set(r.id, r.hz);
    return Object.freeze({ id: r.id, hz: r.hz });
  });
  const seen = /* @__PURE__ */ new Set();
  const bs = Array.from(bindings, (b) => {
    const ref = collection.references.find((r) => r.id === b.referenceId);
    if (!ref || seen.has(b.referenceId) || ids.get(b.rootId) !== ref.rootHz) piFail("invalid reference root binding.");
    seen.add(b.referenceId);
    return Object.freeze({ referenceId: b.referenceId, rootId: b.rootId });
  });
  const c = Object.freeze({ roots: Object.freeze(rs), collection, bindings: Object.freeze(bs) });
  piContexts.add(c);
  return c;
}
function piStore(a) {
  const v = Object.freeze(a);
  piIdentities.add(v);
  return v;
}
function absolutePitchIdentity(pitch) {
  if (!Number.isFinite(pitch)) piFail("invalid absolute pitch.");
  piHz(pitchToHz(pitch));
  return piStore({ kind: "absolute", pitch });
}
function intervalPitchIdentity(rootId, interval) {
  piId(rootId);
  intervalValueKey(interval);
  return piStore({ kind: "interval", rootId, interval });
}
function degreePitchIdentity(position) {
  qualifiedPitchPositionKey(position);
  return piStore({ kind: "degree", position: Object.freeze({ ...position }) });
}
function piExact(c, a) {
  if (!piContexts.has(c) || !piIdentities.has(a)) piFail("expected validated context and identity.");
  if (a.kind === "absolute") return null;
  const position = a.kind === "degree" ? resolvePitchReferencePosition(c.collection, a.position) : null;
  const rootId = a.kind === "interval" ? a.rootId : c.bindings.find((b) => b.referenceId === a.position.referenceId)?.rootId;
  const root = c.roots.find((r) => r.id === rootId);
  if (!root) piFail("unresolved root.");
  return { root, interval: a.kind === "interval" ? a.interval : position.interval };
}
function resolveMusicalPitch(c, a) {
  const exact = piExact(c, a);
  if (a.kind === "absolute") return Object.freeze({ identity: a, pitch: a.pitch, hz: piHz(pitchToHz(a.pitch)), rootId: null, interval: null });
  const { root, interval } = exact;
  const relative = evaluateIntervalValueCents(interval), base = hzToPitch(root.hz), pitch = base + relative;
  if (!Number.isFinite(pitch) || interval.terms.length && (pitch === base || Math.abs(pitch - base - relative) > Math.max(1e-12, Math.abs(relative) * 1e-9))) piFail("pitch loses numerical precision.");
  const hz = piHz(pitchToHz(pitch));
  if (Math.abs(hzToPitch(hz) - pitch) > 1e-8) piFail("frequency round trip loses numerical precision.");
  return Object.freeze({ identity: a, pitch, hz, rootId: root.id, interval });
}
function compareMusicalPitchExact(c, a, b) {
  const x = piExact(c, a), y = piExact(c, b);
  return x !== null && y !== null && x.root.id === y.root.id ? equalIntervalValues(x.interval, y.interval) : null;
}

// src/ji/collections.ts
function check2(ok) {
  if (!ok) throw new InvariantViolationError("Expected bounded positive JI inputs.");
}
function ratios(xs) {
  check2(xs.length > 0 && xs.length <= 512);
  return normalizeIntervalValues(xs.map(makeRationalExpr));
}
function harmonicSegment(first, last, kind = "harmonic") {
  check2(
    first > 0n && last >= first && last - first < 512n && last < 1n << 128n && (kind === "harmonic" || kind === "subharmonic")
  );
  const indices = Array.from(
    { length: Number(last - first) + 1 },
    (_, i) => kind === "harmonic" ? first + BigInt(i) : last - BigInt(i)
  );
  const values = ratios(
    indices.map(
      (i) => kind === "harmonic" ? BigRational.from(i, first) : BigRational.from(last, i)
    )
  );
  return indices.map((partial, i) => ({ kind, partial, interval: values[i] }));
}
function tonalityDiamond(factors, period) {
  check2(
    factors.length > 0 && factors.length <= 32 && new Set(factors).size === factors.length && factors.every((f) => f > 0n && f < 1n << 64n)
  );
  const basis = ratios(factors.map((f) => BigRational.from(f)));
  const classes = /* @__PURE__ */ new Map();
  basis.forEach(
    (a, i) => basis.forEach((b, j) => {
      const { remainder, index } = reduceIntervalValueToPeriod(divideIntervalValues(a, b), period);
      const key = intervalValueKey(remainder), item = classes.get(key) ?? { interval: remainder, pairs: [] };
      item.pairs.push({ numerator: factors[i], denominator: factors[j], periodIndex: index });
      classes.set(key, item);
    })
  );
  return [...classes.values()].sort((a, b) => compareIntervalValues(a.interval, b.interval));
}
function oddLimitDiamond(limit) {
  check2(Number.isSafeInteger(limit) && limit > 0 && limit <= 63 && limit % 2 === 1);
  return tonalityDiamond(
    Array.from({ length: (limit + 1) / 2 }, (_, i) => BigInt(2 * i + 1)),
    ratios([BigRational.from(2n)])[0]
  );
}
function jiLattice(subgroup2, bounds) {
  check2(bounds.length === subgroup2.dimension);
  let points = [[]];
  for (const [lo, hi] of bounds) {
    check2(
      lo <= hi && abs(lo) <= 1000000n && abs(hi) <= 1000000n && BigInt(points.length) * (hi - lo + 1n) <= 512n
    );
    points = points.flatMap(
      (p) => Array.from({ length: Number(hi - lo + 1n) }, (_, i) => [...p, lo + BigInt(i)])
    );
  }
  return points.map((coordinates) => ({
    coordinates,
    interval: intervalFromSubgroupCoordinates(subgroup2, coordinates)
  }));
}
function analyzeJiChord(values, subgroup2) {
  check2(values.length > 0 && values.length <= 512);
  const intervals = values.map(intervalValueToRational);
  let numerator = 0n, denominator = 1n;
  for (const r of intervals) {
    numerator = gcd(numerator, r.num);
    denominator = lcm(denominator, r.den);
    check2(denominator.toString(2).length <= 65536);
  }
  const fundamental = BigRational.from(numerator, denominator);
  return {
    fundamental,
    partials: intervals.map((r) => r.div(fundamental).num),
    coordinates: subgroup2 ? values.map((x) => subgroupCoordinates(subgroup2, x)) : null
  };
}
function jiDistance(a, b) {
  const comma = divideIntervalValues(a, b), r = intervalValueToRational(comma);
  const benedettiHeight = r.num * r.den;
  const tenneyHeight = comma.terms.reduce(
    (sum, t) => sum + Number(abs(t.exponent.num)) * Math.log2(Number(t.prime)),
    0
  );
  return { comma, benedettiHeight, tenneyHeight };
}

// src/temperament/approx/tuning.ts
function justPrimeCents(basis) {
  return basis.primes.map((prime) => 1200 * Math.log2(Number(prime)));
}
function rowsAsNumbers(mapping) {
  return mapping.matrix.map((row) => row.map((value) => Number(value)));
}
function assertTuningFits(mapping, tuning) {
  if (!tuning.generatorsCents.every(Number.isFinite) || tuning.generatorsCents.length !== mapping.matrix.length) {
    throw new InvariantViolationError("A tuning needs one generator size per mapping row.");
  }
}
function tuningMapCents(mapping, tuning) {
  assertTuningFits(mapping, tuning);
  const rows = rowsAsNumbers(mapping);
  return mapping.subgroup.basis.map(
    (_, i) => rows.reduce((sum, row, a) => sum + (tuning.generatorsCents[a] ?? 0) * (row[i] ?? 0), 0)
  );
}
function primeErrorsCents(mapping, tuning) {
  const just = mapping.subgroup.basis.map(evaluateIntervalValueCents);
  return tuningMapCents(mapping, tuning).map((cents, i) => cents - (just[i] ?? 0));
}
function temperedMonzoCents(mapping, tuning, monzo) {
  assertTuningFits(mapping, tuning);
  return mapMonzo(mapping, monzo).reduce(
    (sum, count, a) => sum + Number(count) * (tuning.generatorsCents[a] ?? 0),
    0
  );
}
function solveLinear(matrix, rhs) {
  const n2 = rhs.length;
  const m = matrix.map((row, i) => [...row, rhs[i] ?? 0]);
  for (let col = 0; col < n2; col += 1) {
    let pivot = col;
    for (let r = col + 1; r < n2; r += 1) {
      if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    }
    if (!(Math.abs(m[pivot][col]) > 1e-12)) {
      throw new InvariantViolationError("This mapping does not determine a unique tuning.");
    }
    [m[col], m[pivot]] = [m[pivot], m[col]];
    for (let r = 0; r < n2; r += 1) {
      if (r === col) continue;
      const factor = m[r][col] / m[col][col];
      for (let c = col; c <= n2; c += 1) m[r][c] -= factor * m[col][c];
    }
  }
  const result = m.map((row, i) => row[n2] / row[i]);
  if (!result.every(Number.isFinite))
    throw new InvariantViolationError("Numerically unstable tuning.");
  return result;
}
function solveTuning(mapping, problem) {
  const rows = rowsAsNumbers(mapping);
  const just = mapping.subgroup.basis.map(evaluateIntervalValueCents);
  const d = just.length;
  const r = rows.length;
  const weighted = rows.map((row) => row.map((value, i) => value * (problem.weights[i] ?? 0)));
  const target = just.map((value, i) => value * (problem.weights[i] ?? 0));
  const inner = (x, y) => {
    let total = 0;
    for (let i = 0; i < d; i += 1) {
      for (let k = 0; k < d; k += 1)
        total += (x[i] ?? 0) * (problem.metric[i]?.[k] ?? 0) * (y[k] ?? 0);
    }
    return total;
  };
  const gram = weighted.map((a) => weighted.map((b) => inner(a, b)));
  const rhs = weighted.map((a) => inner(a, target));
  if (!problem.pureReference) {
    return { generatorsCents: solveLinear(gram, rhs) };
  }
  const constraint = rows.map((row) => row[0] ?? 0);
  const system = gram.map((row, a) => [...row, constraint[a] ?? 0]);
  system.push([...constraint, 0]);
  const solution = solveLinear(system, [...rhs, just[0] ?? 0]);
  return { generatorsCents: solution.slice(0, r) };
}
function weilMetric(size) {
  return Array.from(
    { length: size },
    (_, i) => Array.from({ length: size }, (_2, k) => (i === k ? 1 : 0) - 1 / (size + 1))
  );
}
function weilWeights(mapping) {
  return mapping.subgroup.basis.map(
    (v) => 1 / v.terms.reduce((h, t) => h + Math.abs(Number(t.exponent.num)) * Math.log2(Number(t.prime)), 0)
  );
}
function weilEuclideanTuning(mapping) {
  const d = mapping.subgroup.basis.length;
  return solveTuning(mapping, {
    weights: weilWeights(mapping),
    metric: weilMetric(d),
    pureReference: false
  });
}
function constrainedWeilEuclideanTuning(mapping) {
  const d = mapping.subgroup.basis.length;
  return solveTuning(mapping, {
    weights: weilWeights(mapping),
    metric: weilMetric(d),
    pureReference: true
  });
}
function primeLeastSquaresTuning(mapping) {
  const d = mapping.subgroup.basis.length;
  const weights = mapping.subgroup.basis.map((_, i) => i === 0 ? 0 : 1);
  const identity = Array.from(
    { length: d },
    (_, i) => Array.from({ length: d }, (_2, k) => i === k ? 1 : 0)
  );
  return solveTuning(mapping, { weights, metric: identity, pureReference: true });
}
function minGeneratorForm(mapping, tuning) {
  assertTuningFits(mapping, tuning);
  const [periodRow, generatorRow] = mapping.matrix;
  if (mapping.matrix.length !== 2 || periodRow === void 0 || generatorRow === void 0) {
    throw new InvariantViolationError("Min-generator form applies to rank-2 mappings only.");
  }
  if (generatorRow[0] !== 0n) {
    throw new InvariantViolationError(
      "Put the mapping in period-generator form first (canonicalMapping)."
    );
  }
  const period = tuning.generatorsCents[0] ?? Number.NaN;
  let generator = tuning.generatorsCents[1] ?? Number.NaN;
  if (!(period > 0) || !Number.isFinite(generator)) {
    throw new InvariantViolationError(
      "The tuning must give a positive period and a finite generator."
    );
  }
  let first = [...periodRow];
  let second = [...generatorRow];
  const shift = Math.floor(generator / period);
  generator -= shift * period;
  first = first.map((value, i) => value + BigInt(shift) * (second[i] ?? 0n));
  if (generator > period / 2) {
    generator = period - generator;
    first = first.map((value, i) => value + (second[i] ?? 0n));
    second = second.map((value) => -value);
  }
  return {
    mapping: createRegularTemperamentMapping(mapping.subgroup, [first, second]),
    tuning: { generatorsCents: [period, generator] }
  };
}
function compareGeneratorTunings(mapping, tunings) {
  return tunings.map((tuning) => {
    const errors = primeErrorsCents(mapping, tuning);
    return {
      tuning,
      errors,
      rmsError: Math.sqrt(errors.reduce((a, x) => a + x * x, 0) / errors.length),
      maxError: Math.max(...errors.map(Math.abs))
    };
  }).sort((a, b) => a.rmsError - b.rmsError);
}
function generatorTargets(mapping, intervals) {
  const [periodRow, generatorRow] = mapping.matrix;
  const reference = mapping.subgroup.basis[0];
  if (mapping.matrix.length !== 2 || !periodRow || !generatorRow || !reference || generatorRow[0] !== 0n || !((periodRow[0] ?? 0n) > 0n)) {
    throw new InvariantViolationError("Expected a rank-2 mapping in period-generator form.");
  }
  const period = evaluateIntervalValueCents(reference) / Number(periodRow[0]);
  const targets = intervals.map((interval) => {
    const [periods, count] = mapTemperamentInterval(mapping, interval).generatorCoordinates;
    return {
      count: Number(count),
      size: evaluateIntervalValueCents(interval) - Number(periods) * period
    };
  });
  if (!targets.some((t) => t.count !== 0)) {
    throw new InvariantViolationError("None of these intervals depends on the generator.");
  }
  return { period, targets };
}
function targetLeastSquaresTuning(mapping, intervals) {
  const { period, targets } = generatorTargets(mapping, intervals);
  const top = targets.reduce((sum, t) => sum + t.count * t.size, 0);
  const bottom = targets.reduce((sum, t) => sum + t.count * t.count, 0);
  return { generatorsCents: [period, top / bottom] };
}
function minimaxTuning(mapping, intervals) {
  const { period, targets } = generatorTargets(mapping, intervals);
  if (targets.length > 256) throw new InvariantViolationError("At most 256 intervals.");
  const worst = (g) => targets.reduce((most, t) => Math.max(most, Math.abs(t.count * g - t.size)), 0);
  const crossings = [];
  targets.forEach((a, i) => {
    if (a.count !== 0) crossings.push(a.size / a.count);
    for (const b of targets.slice(0, i)) {
      if (a.count !== b.count) crossings.push((a.size - b.size) / (a.count - b.count));
      if (a.count !== -b.count) crossings.push((a.size + b.size) / (a.count + b.count));
    }
  });
  const errors = crossings.map(worst);
  const least = errors.reduce((a, b) => Math.min(a, b), Infinity);
  const good = crossings.filter((_, i) => errors[i] <= least + 1e-9);
  const low = Math.min(...good);
  const high = Math.max(...good);
  const middle = targetLeastSquaresTuning(mapping, intervals).generatorsCents[1];
  return { generatorsCents: [period, Math.min(high, Math.max(low, middle))] };
}
function edGeneratorSteps(mapping, val) {
  const [periodRow, generatorRow] = mapping.matrix;
  const q2 = periodRow?.[0];
  if (mapping.matrix.length !== 2 || !periodRow || !generatorRow || !q2 || generatorRow[0] !== 0n) {
    throw new InvariantViolationError("Expected a rank-2 mapping in period-generator form.");
  }
  if (val.length !== periodRow.length || val[0] % q2 !== 0n) return null;
  const period = val[0] / q2;
  const i = generatorRow.findIndex((x) => x !== 0n);
  const rest = val[i] - period * periodRow[i];
  if (rest % generatorRow[i] !== 0n) return null;
  const generator = rest / generatorRow[i];
  return val.every((x, k) => x === period * periodRow[k] + generator * generatorRow[k]) ? { period, generator } : null;
}

// src/equaldiv/analysis.ts
function commonEd(a, b) {
  if (a <= 0n || b <= 0n) throw new InvariantViolationError("Expected positive division counts.");
  const divisions = lcm(a, b);
  return { divisions, left: divisions / a, right: divisions / b };
}
function edValTuning(val, n2, period) {
  if (n2 <= 0n || n2 > 4096n || valSteps(val, period) !== n2)
    throw new InvariantViolationError(
      "The val must map this period to the requested division count."
    );
  const mapping = createRegularTemperamentMapping(val.subgroup, [val.entries]);
  return createTemperamentGeneratorTuning(mapping, [
    powerIntervalValue(period, BigRational.from(1n, n2))
  ]);
}
function analyzeEd(val, n2, period, intervals) {
  if (!intervals.length || intervals.length > 512)
    throw new InvariantViolationError("Expected 1\u2013512 test intervals.");
  const points = intervals.map((interval) => {
    const steps = valSteps(val, interval), nearest = nearestEdIndex(interval, n2, period);
    const realized = powerIntervalValue(period, BigRational.from(steps, n2));
    const centsError = evaluateIntervalValueCents(divideIntervalValues(realized, interval));
    return {
      interval,
      steps,
      nearest,
      realized,
      centsError,
      absoluteError: Math.abs(centsError),
      consistent: steps === nearest
    };
  });
  const mapping = createRegularTemperamentMapping(val.subgroup, [val.entries]);
  const periodSteps = valSteps(val, period);
  return {
    val,
    divisions: n2,
    periodSteps,
    periodMatches: periodSteps === n2,
    points,
    kernel: temperamentKernelBasis(mapping),
    consistent: periodSteps === n2 && points.every((p) => p.consistent),
    maxError: Math.max(...points.map((x) => x.absoluteError)),
    rmsError: Math.sqrt(points.reduce((a, x) => a + x.centsError ** 2, 0) / points.length)
  };
}
function rankEqualDivisions(s, period, intervals, counts) {
  if (!counts.length || counts.length > 512 || counts.length * intervals.length > 8192)
    throw new InvariantViolationError("ED ranking work limit.");
  return counts.map((n2) => analyzeEd(patentVal(n2, s, period), n2, period, intervals)).sort((a, b) => a.rmsError - b.rmsError || Number(a.divisions - b.divisions));
}

// src/scales/pattern/discovery.ts
function mosEmbeddings(a, b, n2) {
  createMosPattern(a, b);
  if (!Number.isSafeInteger(n2) || n2 < 1 || n2 > 4096)
    throw new InvariantViolationError("Expected 1\u20134096 divisions.");
  const result = [];
  for (let s = 1; s * (a + b) < n2; s++) {
    const L = (n2 - b * s) / a;
    if (Number.isInteger(L)) result.push({ a, b, L, s });
  }
  return result;
}
function mosBrightness(pattern) {
  const p = rotateMosPattern(pattern, 0);
  return Array.from({ length: p.primitiveLength }, (_, rotation) => {
    const mode = rotateMosPattern(p, rotation);
    const brightness = mode.degrees.reduce(
      (h, d, i) => h + (d.outgoing === "L" ? mode.degrees.length - 1 - i : 0),
      0
    );
    return { rotation, mode, brightness };
  }).sort((a, b) => b.brightness - a.brightness);
}
function mosDaughters(pattern) {
  const { largeCount: a, smallCount: b } = rotateMosPattern(pattern, 0);
  return { hard: createMosPattern(a, a + b), soft: createMosPattern(a + b, a) };
}
function mosParent(pattern) {
  const { largeCount: a, smallCount: b } = rotateMosPattern(pattern, 0);
  return a === b ? null : createMosPattern(Math.min(a, b), Math.abs(a - b));
}
var pow = (x, k) => powerIntervalValue(x, BigRational.from(BigInt(k)));
var q = (a, b) => BigRational.from(BigInt(a), BigInt(b));
function discoverMos(generator, period, maxDegrees = 128) {
  if (!Number.isSafeInteger(maxDegrees) || maxDegrees < 2 || maxDegrees > MOS_LIMITS.degrees)
    throw new InvariantViolationError("Invalid MOS chain bound.");
  const g = reduceIntervalValueToPeriod(generator, period).remainder;
  if (!g.terms.length) return { levels: [], equalDivision: 1 };
  let a = 0, b = 1, c = 1, d = 1;
  const levels = [];
  while (b + d <= maxDegrees) {
    const left = divideIntervalValues(pow(g, b), pow(period, a));
    const right = divideIntervalValues(pow(period, c), pow(g, d));
    const cmp = compareIntervalValues(left, right);
    if (cmp === 0) return { levels, equalDivision: b + d };
    const upper = cmp > 0;
    const large = upper ? left : right, small = upper ? right : left;
    const boundary = q(a + c, b + d);
    const pattern = createMosPattern(upper ? d : b, upper ? b : d);
    levels.push({
      cardinality: b + d,
      pattern,
      large,
      small,
      lower: upper ? boundary : q(a, b),
      upper: upper ? q(c, d) : boundary,
      hardnessVsTwo: compareIntervalValues(large, composeIntervalValues(small, small))
    });
    if (upper) {
      a += c;
      b += d;
    } else {
      c += a;
      d += b;
    }
  }
  return { levels, equalDivision: null };
}

// src/tuning/chain.ts
var chains = /* @__PURE__ */ new WeakMap();
function chainConstruction(t) {
  return chains.get(t);
}
function createChainTuning(id, rootHz, recipe) {
  const { period, generator, count, down, mapping, aliases } = recipe;
  if (!Number.isSafeInteger(down) || down < 0 || down >= count)
    throw new InvariantViolationError("Expected a generator chain including the root.");
  if (mapping) createTemperamentGeneratorTuning(mapping, [period, generator]);
  const chain = createGeneratorScale({ id, period, generator, start: -BigInt(down), count });
  const t = createTuningReference({
    id,
    rootHz,
    period,
    members: chain.degrees.flatMap(
      (d) => (aliases ? d.provenance : [d]).map((x) => ({ id: x.id, interval: d.interval }))
    )
  });
  const merged = !!aliases && chain.degrees.length < count;
  chains.set(
    t,
    Object.freeze({
      period,
      generator,
      count,
      down,
      ...mapping ? { mapping } : {},
      ...merged ? { aliases: true } : {}
    })
  );
  return t;
}
export {
  BigRational,
  EXACT_SCALE_LIMITS,
  INTERVAL_DIVISION_LIMITS,
  INTERVAL_VALUE_LIMITS,
  InvariantViolationError,
  MOS_LIMITS,
  NonExactOperationError,
  PITCH_IDENTITY_LIMITS,
  PITCH_PROJECTION_LIMITS,
  PITCH_REFERENCE_COLLECTION_FORMAT,
  PITCH_REFERENCE_COLLECTION_LIMITS,
  RATIONAL_DOCUMENT_LIMITS,
  SCALE_ANALYSIS_LIMITS,
  SYMBOLIC_DOCUMENT_LIMITS,
  TEMPERAMENT_CATALOG,
  TEMPERAMENT_LIMITS,
  TUNING_REFERENCE_FORMAT,
  TUNING_REFERENCE_LIMITS,
  absolutePitchIdentity,
  analyzeConstantStructure,
  analyzeEd,
  analyzeExactScale,
  analyzeJiChord,
  analyzeMv2,
  analyzeMv3,
  applyPeriodShift,
  approximateDivisionCoordinate,
  buildExactScaleStepPattern,
  buildGeneratorStack,
  buildIntervalDivisionPoints,
  buildScaleFromGenerator,
  buildScaleFromIntervals,
  canonicalMapping,
  canonicalizeExactIntervalSet,
  canonicalizeIntervalExpr,
  canonicalizeJiIntervalSet,
  canonicalizeMv2NotationString,
  canonicalizeMv2StepCounts,
  canonicalizeSymbolicPeriodClass,
  catalogMapping,
  centsToRatio,
  chainConstruction,
  changeGeneratorBasis,
  chargeSymbolicDocumentWork,
  classifyJiInterval,
  classifyJiIntervalInSubgroup,
  commaBasis,
  commaLatticeInfo,
  commonEd,
  compareApproxRatios,
  compareExactScaleGeometry,
  compareGeneratorTunings,
  compareIntervalExprStructural,
  compareIntervalValues,
  compareMusicalPitchExact,
  comparePitchReferenceValue,
  compareSymbolicPeriodClass,
  composeIntervalValues,
  constrainedWeilEuclideanTuning,
  convertIntervalNotation,
  countStepSizes,
  createChainTuning,
  createEqualDivisionTuning,
  createExactScale,
  createExactScaleMode,
  createGeneratorScale,
  createIntervalDivision,
  createIntervalDivisionTuning,
  createJustIntonationTuning,
  createMapping,
  createMonzo,
  createMosPattern,
  createMosSelection,
  createOtonalDivisionTuning,
  createPitchIdentityContext,
  createPitchReferenceCollection,
  createPrimeBasis,
  createPrimeTemperamentSubgroup,
  createRegularTemperamentMapping,
  createScaleFromTemperament,
  createScaleFromTuning,
  createScalePitchReference,
  createSymbolicPeriodClass,
  createTemperamentGeneratorTuning,
  createTemperamentSubgroup,
  createTuningPitchReference,
  createTuningReference,
  createUtonalDivisionTuning,
  createVal,
  degreePitchIdentity,
  deserializeTuningReference,
  discoverMos,
  divideIntervalValues,
  divisionConstruction,
  dotInteger,
  dualIntervalDivision,
  edGeneratorSteps,
  edStepToRationalExact,
  edValTuning,
  equalIntervalExpr,
  equalIntervalValues,
  evaluateIntervalExprApproximately,
  evaluateIntervalExprExactly,
  evaluateIntervalExprExactlyOrThrow,
  evaluateIntervalValueCents,
  evaluateIntervalValueRatio,
  evaluateToCents,
  evaluateToDecimalRatio,
  evaluateTuningInventory,
  evaluateTuningPosition,
  evaluateTuningPositions,
  exactComplexityOfBigRational,
  exactComplexityOfMonzo,
  exactDivisionCoordinate,
  exactGenericIntervalSpectra,
  exactScaleDegreeValue,
  exactScalePeriod,
  exactScaleSteps,
  exportKbm,
  exportMts,
  exportScl,
  exportTun,
  extendPrimeBasis,
  factorInteger,
  findCatalogTemperament,
  fitNearestEdStep,
  fitRationalApproximation,
  formatApproxNumber,
  formatCanonicalMv2Notation,
  formatEdStep,
  formatExactInterval,
  formatMapping,
  formatMonzo,
  formatNotation,
  formatNotationDetailed,
  formatVal,
  fromMonzoInBasis,
  fromSparseMonzo,
  generateJiIntervals,
  harmonicSegment,
  hasPrimeInBasis,
  hashMonzo,
  hermiteNormalForm,
  hzToPitch,
  hzToRelativePitch,
  indexOfPrimeInBasis,
  integerNullspace,
  interpolatePitch,
  intervalAtDivisionCoordinate,
  intervalBetween,
  intervalExprStructuralKey,
  intervalFromSubgroupCoordinates,
  intervalPitchIdentity,
  intervalStructuralKey,
  intervalValueKey,
  intervalValueToRational,
  invertIntervalValue,
  isConstantStructure,
  isEdStepExactlyConvertible,
  isInPrimeSubgroup,
  isIntervalExpr,
  isIntervalExprExactlyEvaluable,
  isMv2,
  isMv3,
  isPitchReferenceCollection,
  isPrimeBigInt,
  isTemperedComma,
  isTuningReference,
  iterateGenerator,
  jiDistance,
  jiIntervalStructuralKey,
  jiLattice,
  joinTemperaments,
  joinVals,
  justPrimeCents,
  makeEdStepExpr,
  makeMulExpr,
  makePowExpr,
  makeRationalExpr,
  mapIntervalDivisionCoordinate,
  mapKeyboard,
  mapMonzo,
  mapSubgroupCoordinates,
  mapTemperamentInterval,
  mappingFromCommas,
  mappingsEquivalent,
  matrixRank,
  meetTemperaments,
  midiByte,
  minGeneratorForm,
  minimaxTuning,
  mosBrightness,
  mosConstruction,
  mosDaughters,
  mosEmbeddings,
  mosParent,
  nearestEdIndex,
  nearestPeriodPitch,
  nextPrimeAfter,
  normalizeIntervalValue,
  normalizeIntervalValues,
  oddLimitDiamond,
  oddLimitOfBigRational,
  parseCents,
  parseDecimalRatio,
  parseEdStep,
  parseExactInterval,
  parseFraction,
  parseIntervalValueKey,
  parseIntervalValueKeys,
  parseMapping,
  parseMonzo,
  parseMosPattern,
  parseMv2Notation,
  parseNotation,
  parseNotationAuto,
  parseVal,
  patentVal,
  periodGuidesInRange,
  periodPitch,
  pitchToHz,
  powerIntervalValue,
  primeErrorsCents,
  primeLeastSquaresTuning,
  primeLimitOfBigRational,
  primesUpTo,
  projectPitchReferenceGuides,
  qualifiedPitchMemberKey,
  qualifiedPitchPositionKey,
  rankEqualDivisions,
  ratioToApproxNumber,
  ratioToCents,
  realizeMosHardness,
  realizeMosSteps,
  realizeMosWeights,
  realizeTemperamentCoordinates,
  realizeTemperamentInterval,
  rebaseTemperament,
  recoverMosGenerators,
  reduceExactIntervalExprToPeriodClass,
  reduceIntervalValueToPeriod,
  reduceToPeriod,
  refineIntervalDivision,
  reflectIntervalDivisionValue,
  relativePitchToHz,
  removePitchReference,
  resolveMusicalPitch,
  resolvePitchReferencePosition,
  resolvePitchReferencePositions,
  rotateExactScaleMode,
  rotateMosPattern,
  selectPitchReferenceMembers,
  serializeTuningReference,
  snapPitchReference,
  stableHashIntervalExpr,
  stableHashMonzoShape,
  stableHashString,
  subgroupCoordinates,
  supportingEdos,
  targetLeastSquaresTuning,
  temperamentComplexity,
  temperamentKernelBasis,
  temperedMonzoCents,
  tempersOut,
  toMonzoAutoBasis,
  toMonzoInBasis,
  toMonzoWithExtendedBasis,
  toSparseMonzo,
  tonalityDiamond,
  transpose,
  transposeExactScale,
  transposeExactScaleMode,
  tuningMapCents,
  valSteps,
  valTempersOut,
  validateTemperamentKernelBasis,
  validateUniversalFormatOptions,
  weilEuclideanTuning,
  withPitchReference,
  withRationalDocumentBudget,
  withSymbolicDocumentBudget
};
