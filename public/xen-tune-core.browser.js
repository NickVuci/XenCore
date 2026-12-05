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
var normalizeSign = (num, den) => {
  if (den < 0n) {
    return { num: -num, den: -den };
  }
  return { num, den };
};

// src/core/errors.ts
class InvariantViolationError extends Error {
  constructor(message) {
    super(message);
    this.name = "InvariantViolationError";
  }
}

class NonExactOperationError extends Error {
  constructor(message) {
    super(message);
    this.name = "NonExactOperationError";
  }
}

// src/core/bigRational.ts
// Persistence-scoped exact rational guard. Ordinary mathematical calls keep
// their established behavior; input and intermediate sizes are bounded only
// during a synchronous document validation operation.
export const RATIONAL_DOCUMENT_LIMITS=Object.freeze({intermediateBits:16384,workBits:536870912});
let rationalDocumentWork=null;
export function withRationalDocumentBudget(operation){
 if(rationalDocumentWork!==null||typeof operation!=='function')throw new InvariantViolationError('Invalid or nested rational document budget.');
 rationalDocumentWork=0;
 try{const result=operation();if(result&&typeof result.then==='function')throw new InvariantViolationError('Rational document budget must be synchronous.');return result;}
 finally{rationalDocumentWork=null;}
}
function rdBits(n){return (n<0n?-n:n).toString(2).length;}
function rdCharge(cost){
 if(rationalDocumentWork===null)return;
 rationalDocumentWork+=cost;if(rationalDocumentWork>RATIONAL_DOCUMENT_LIMITS.workBits)throw new InvariantViolationError('Rational document arithmetic work limit exceeded.');
}
function rdSize(...values){
 if(rationalDocumentWork===null)return;
 const bits=values.map(rdBits);if(bits.some(n=>n>RATIONAL_DOCUMENT_LIMITS.intermediateBits))throw new InvariantViolationError('Rational document intermediate size limit exceeded.');
 rdCharge(bits.reduce((a,b)=>a+b,0));
}
function rdBinary(a,b){
 if(rationalDocumentWork===null)return;
 rdSize(a.num,a.den,b.num,b.den);
 const max=Math.max(rdBits(a.num)+rdBits(b.den),rdBits(b.num)+rdBits(a.den),rdBits(a.num)+rdBits(b.num),rdBits(a.den)+rdBits(b.den))+1;
 if(max>RATIONAL_DOCUMENT_LIMITS.intermediateBits)throw new InvariantViolationError('Rational document intermediate size limit exceeded.');
}
function rdGcd(a,b){
 if(rationalDocumentWork===null)return gcd(a,b);
 rdSize(a,b);while(b!==0n){rdCharge(rdBits(a)+rdBits(b));const r=a%b;a=b;b=r;}return a;
}

class BigRational {
  _num;
  _den;
  constructor(num, den) {
    this._num = num;
    this._den = den;
  }
  static from(num, den = 1n) {
    rdSize(num,den);
    if (den === 0n) {
      throw new InvariantViolationError("Denominator must not be zero.");
    }
    const signed = normalizeSign(num, den);
    if (signed.num === 0n) {
      return new BigRational(0n, 1n);
    }
    const divisor = rdGcd(abs(signed.num), signed.den);
    return new BigRational(signed.num / divisor, signed.den / divisor);
  }
  static fromInt(value) {
    if (typeof value === "number") {
      if (!Number.isSafeInteger(value)) {
        throw new NonExactOperationError("Number input must be a safe integer.");
      }
      return BigRational.from(BigInt(value));
    }
    return BigRational.from(value);
  }
  get num() {
    return this._num;
  }
  get den() {
    return this._den;
  }
  add(other) {
    rdBinary(this,other);
    return BigRational.from(this._num * other._den + other._num * this._den, this._den * other._den);
  }
  sub(other) {
    rdBinary(this,other);
    return BigRational.from(this._num * other._den - other._num * this._den, this._den * other._den);
  }
  mul(other) {
    rdBinary(this,other);
    const g1 = rdGcd(abs(this._num), other._den);
    const g2 = rdGcd(abs(other._num), this._den);
    const leftNum = this._num / g1;
    const rightDen = other._den / g1;
    const rightNum = other._num / g2;
    const leftDen = this._den / g2;
    return BigRational.from(leftNum * rightNum, leftDen * rightDen);
  }
  div(other) {
    rdBinary(this,other);
    if (other._num === 0n) {
      throw new InvariantViolationError("Division by zero.");
    }
    const g1 = rdGcd(abs(this._num), abs(other._num));
    const g2 = rdGcd(this._den, other._den);
    const leftNum = this._num / g1;
    const rightNum = other._num / g1;
    const leftDen = this._den / g2;
    const rightDen = other._den / g2;
    return BigRational.from(leftNum * rightDen, leftDen * rightNum);
  }
  neg() {
    return new BigRational(-this._num, this._den);
  }
  inv() {
    if (this._num === 0n) {
      throw new InvariantViolationError("Cannot invert zero.");
    }
    return BigRational.from(this._den, this._num);
  }
  abs() {
    if (this._num >= 0n) {
      return this;
    }
    return new BigRational(-this._num, this._den);
  }
  cmp(other) {
    rdBinary(this,other);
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
}
// src/core/types.ts
function isPositiveRational(value) {
  return value.num > 0n;
}
function isNonUnisonPeriod(value) {
  return value.num !== value.den;
}
function makeRationalExpr(value) {
  if (!isPositiveRational(value)) {
    throw new InvariantViolationError("Symbolic rational interval expressions must be strictly positive.");
  }
  return {
    kind: "rational",
    value
  };
}
function makeEdStepExpr(steps, divisions, period) {
  if (divisions < 1n) {
    throw new InvariantViolationError("ED-step symbolic expressions require divisions >= 1.");
  }
  if (!isPositiveRational(period)) {
    throw new InvariantViolationError("ED-step symbolic expressions require a strictly positive period.");
  }
  if (!isNonUnisonPeriod(period)) {
    throw new InvariantViolationError("ED-step symbolic expressions require a non-unison period (not 1/1).");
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
    throw new InvariantViolationError("Multiplicative symbolic expressions require at least one factor.");
  }
  return {
    kind: "mul",
    factors: [...factors]
  };
}
function makePowExpr(base, exponent) {
  if (exponent === 0n) {
    throw new InvariantViolationError("Power symbolic expressions require a non-zero exponent.");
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
  const sorted = [...flattened].sort((left, right) => compareLexicographic(structuralKeyFromCanonical(left), structuralKeyFromCanonical(right)));
  if (sorted.length === 1) {
    const single = sorted[0];
    if (single === undefined) {
      throw new InvariantViolationError("Canonicalization failed to preserve multiplicative factor.");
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
  return compareLexicographic(intervalExprStructuralKey(a), intervalExprStructuralKey(b));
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
    throw new InvariantViolationError("Monzo hash requires basis and exponent vectors of equal length.");
  }
  const canonicalParts = [];
  for (let i = 0;i < basisPrimes.length; i += 1) {
    const prime = basisPrimes[i];
    const exponent = exponents[i];
    if (prime === undefined || exponent === undefined) {
      throw new InvariantViolationError("Monzo hash encountered undefined basis or exponent entries.");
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
    throw new InvariantViolationError("Exact interval sets are defined only for strictly positive intervals.");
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
  const dedup = new Map;
  for (const interval of intervals) {
    if (interval.num <= 0n) {
      throw new InvariantViolationError("Exact interval sets are defined only for strictly positive intervals.");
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
  let low = 1n;
  let high = value;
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
    throw new NonExactOperationError("ED-step expression is not exactly representable as a rational interval.");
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
  if (expr.kind === "rational") {
    return expr.value;
  }
  if (expr.kind === "edStep") {
    return edStepToRationalExact(expr);
  }
  if (expr.kind === "mul") {
    if (expr.factors.length < 1) {
      throw new InvariantViolationError("Exact interval evaluation requires at least one multiplicative factor.");
    }
    let result = BigRational.from(1n, 1n);
    for (const factor of expr.factors) {
      result = result.mul(evaluateIntervalExprExactly(factor));
    }
    return result;
  }
  if (expr.exponent === 0n) {
    throw new InvariantViolationError("Exact interval evaluation rejects zero-power symbolic expressions.");
  }
  return powRationalInteger2(evaluateIntervalExprExactly(expr.base), expr.exponent);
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
  if (exponentPart === undefined) {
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
  if (whole === undefined || whole.length === 0) {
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
  const epsilon = 0.000000000001;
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
  const n = value.num, d = value.den;
  if (n <= 0n) throw new InvariantViolationError("Ratio value must be positive.");
  let exponent = n.toString(2).length - d.toString(2).length;
  if (exponent > 1024 || exponent < -1075)
    throw new InvariantViolationError("Ratio value is outside numerical range.");
  if (exponent >= 0 ? n < d << BigInt(exponent) : n << BigInt(-exponent) < d) exponent--;
  if (exponent > 1023 || exponent < -1075)
    throw new InvariantViolationError("Ratio value is outside numerical range.");
  const shift = Math.max(-971, Math.min(1074, 52 - exponent));
  const scaledN = shift >= 0 ? n << BigInt(shift) : n;
  const scaledD = shift < 0 ? d << BigInt(-shift) : d;
  let q = scaledN / scaledD;
  const twiceRemainder = 2n * (scaledN % scaledD);
  if (twiceRemainder > scaledD || twiceRemainder === scaledD && q % 2n !== 0n) q++;
  const numeric = Number(q) * 2 ** -shift;
  assertFinitePositive(numeric, "Ratio value");
  return numeric;
}
function evaluateIntervalExprApproximately(expr) {
  if (expr.kind === "rational") {
    return ratioToApproxNumber(expr.value);
  }
  if (expr.kind === "edStep") {
    const period = ratioToApproxNumber(expr.period);
    const exponent = Number(expr.steps) / Number(expr.divisions);
    const value = Math.pow(period, exponent);
    assertFinitePositive(value, "ED-step evaluation");
    return value;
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
function isPrimeBigInt(n) {
  if (n < 2n) {
    return false;
  }
  if (n === 2n) {
    return true;
  }
  if (n % 2n === 0n) {
    return false;
  }
  for (let divisor = 3n;divisor * divisor <= n; divisor += 2n) {
    if (n % divisor === 0n) {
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
  for (let candidate = 2n;candidate <= limit; candidate += 1n) {
    if (isPrimeBigInt(candidate)) {
      primes.push(candidate);
    }
  }
  return primes;
}
function nextPrimeAfter(n) {
  if (n < 1n) {
    return 2n;
  }
  let candidate = n + 1n;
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
  for (let i = 0;i < primes.length; i += 1) {
    const prime = primes[i];
    if (prime === undefined) {
      throw new InvariantViolationError("Prime basis contains an undefined entry.");
    }
    if (!isPrimeBigInt(prime)) {
      throw new InvariantViolationError(`Prime basis entries must be prime integers >= 2; got ${prime.toString()}.`);
    }
    if (i > 0) {
      const previous = primes[i - 1];
      if (previous === undefined) {
        throw new InvariantViolationError("Prime basis contains an undefined entry.");
      }
      if (prime <= previous) {
        throw new InvariantViolationError("Prime basis must be strictly ascending with unique entries.");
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
    if (candidate === undefined) {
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
      throw new InvariantViolationError(`Only prime values can extend a basis; got ${prime.toString()}.`);
    }
    if (!merged.includes(prime)) {
      merged.push(prime);
    }
  }
  merged.sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  return createPrimeBasis(merged);
}

// src/basis/factor.ts
function factorInteger(n) {
  if (n <= 0n) {
    throw new InvariantViolationError("Factorization input must be a strictly positive integer.");
  }
  if (n === 1n) {
    return {
      input: 1n,
      factors: []
    };
  }
  const factors = [];
  let remainder = n;
  let exponentOfTwo = 0n;
  while (remainder % 2n === 0n) {
    exponentOfTwo += 1n;
    remainder /= 2n;
  }
  if (exponentOfTwo > 0n) {
    factors.push({ prime: 2n, exponent: exponentOfTwo });
  }
  for (let divisor = 3n;divisor * divisor <= remainder; divisor += 2n) {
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
    input: n,
    factors
  };
}

// src/ji/types.ts
function createMonzo(basis, exponents) {
  if (basis.primes.length !== exponents.length) {
    throw new InvariantViolationError("Monzo exponent vector length must match basis length.");
  }
  return {
    basis: createPrimeBasis(basis.primes),
    exponents: [...exponents]
  };
}
function toSparseMonzo(monzo) {
  const sparse = [];
  for (let i = 0;i < monzo.exponents.length; i += 1) {
    const exponent = monzo.exponents[i];
    if (exponent === undefined) {
      throw new InvariantViolationError("Monzo exponent vector contains an undefined entry.");
    }
    if (exponent !== 0n) {
      const prime = monzo.basis.primes[i];
      if (prime === undefined) {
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
  for (const entry of entries) {
    if (!hasPrimeInBasis(basis, entry.prime)) {
      throw new InvariantViolationError(`Sparse monzo contains prime outside basis: ${entry.prime.toString()}.`);
    }
    const index = indexOfPrimeInBasis(basis, entry.prime);
    if (index < 0) {
      throw new InvariantViolationError("Sparse monzo basis lookup failed.");
    }
    if (exponents[index] !== 0n) {
      throw new InvariantViolationError(`Sparse monzo contains duplicate prime entry: ${entry.prime.toString()}.`);
    }
    exponents[index] = entry.exponent;
  }
  return createMonzo(basis, exponents);
}
function hashMonzo(monzo) {
  return stableHashMonzoShape(monzo.basis.primes, monzo.exponents);
}

// src/convert/exact/rational.ts
function factorExponentMap(n) {
  const factorization = factorInteger(n);
  const map = new Map;
  for (const factor of factorization.factors) {
    map.set(factor.prime, factor.exponent);
  }
  return map;
}
function powBigInt2(base, exponent) {
  let result = 1n;
  for (let i = 0n;i < exponent; i += 1n) {
    result *= base;
  }
  return result;
}
function toMonzoInBasis(ratio, basis) {
  if (ratio.num <= 0n) {
    throw new InvariantViolationError("Rational-to-monzo conversion requires a strictly positive ratio.");
  }
  const numeratorFactors = factorExponentMap(ratio.num);
  const denominatorFactors = factorExponentMap(ratio.den);
  const allPrimes = new Set([
    ...numeratorFactors.keys(),
    ...denominatorFactors.keys()
  ]);
  for (const prime of allPrimes) {
    if (!basis.primes.includes(prime)) {
      throw new InvariantViolationError(`Prime ${prime.toString()} is outside the declared basis.`);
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
    throw new InvariantViolationError("Rational-to-monzo conversion requires a strictly positive ratio.");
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
    throw new InvariantViolationError("Rational-to-monzo conversion requires a strictly positive ratio.");
  }
  const numeratorFactors = factorExponentMap(ratio.num);
  const denominatorFactors = factorExponentMap(ratio.den);
  const primeSet = new Set([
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
    throw new InvariantViolationError("Monzo exponent vector length must match basis length.");
  }
  let numerator = 1n;
  let denominator = 1n;
  for (let i = 0;i < monzo.exponents.length; i += 1) {
    const exponent = monzo.exponents[i];
    const prime = monzo.basis.primes[i];
    if (exponent === undefined || prime === undefined) {
      throw new InvariantViolationError("Monzo contains undefined basis or exponent entries.");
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
    throw new InvariantViolationError("Decimal-ratio evaluation requires a finite positive ratio value.");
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
    if (rawNum === undefined || rawDen === undefined) {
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
    if (rawWhole === undefined || rawFraction === undefined) {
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
  if (constraints.maxNumerator !== undefined && constraints.maxNumerator < 1n) {
    throw new InvariantViolationError("Rational-fit maxNumerator must be >= 1 when set.");
  }
  const targetRatio = parseStrictPositiveDecimal(target.value);
  if (targetRatio.num <= 0n) {
    throw new InvariantViolationError("Rational-fit target must be strictly positive.");
  }
  let bestNumerator = 0n;
  let bestDenominator = 1n;
  let bestError = null;
  for (let denominator = 1n;denominator <= constraints.maxDenominator; denominator += 1n) {
    const scaled = targetRatio.num * denominator;
    const floorNumerator = scaled / targetRatio.den;
    const candidates = [floorNumerator, floorNumerator + 1n];
    for (const numerator of candidates) {
      if (numerator < 1n) {
        continue;
      }
      if (constraints.maxNumerator !== undefined && numerator > constraints.maxNumerator) {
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
        const compareDenominator = compareFractions(denominator, 1n, bestDenominator, 1n);
        if (compareDenominator < 0 || compareDenominator === 0 && numerator < bestNumerator) {
          bestNumerator = numerator;
          bestDenominator = denominator;
          bestError = error;
        }
      }
    }
  }
  if (bestError === null) {
    throw new InvariantViolationError("Rational-fit constraints produced no candidate approximation.");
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
  if (original === undefined) {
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
      meta: withOptionalOriginal({
        source: "decimalRatio",
        precision: format.precision,
        rounding: format.rounding,
        note: "formatted decimal-ratio output"
      }, parsed.value.meta.original)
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
    meta: withOptionalOriginal({
      source: "decimalRatio",
      precision: format.precision,
      rounding: format.rounding,
      note: "converted from cents"
    }, parsed.value.meta.original)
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
      meta: withOptionalOriginal({
        source: "cents",
        precision: format.precision,
        rounding: format.rounding,
        note: "formatted cents output"
      }, parsed.value.meta.original)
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
    meta: withOptionalOriginal({
      source: "cents",
      precision: format.precision,
      rounding: format.rounding,
      note: "converted from decimal ratio"
    }, parsed.value.meta.original)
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
    if (options.rationalFit === undefined) {
      throw new InvariantViolationError("Converting decimal or cents notation to fraction requires explicit rational-fit constraints.");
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
    const approx = toDecimalRatioApprox(input, options.format);
    return {
      from: input.notation,
      to: target,
      value: approx.value,
      exactness: "approx",
      approxValue: approx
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
    throw new InvariantViolationError("ED fit requires a strictly positive non-unison period.");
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
    throw new InvariantViolationError("Approximate comparison requires matching source units (for example cents vs cents).");
  }
  const leftValue = parseStrictDecimal3(left.value, "Left ApproxRatio value");
  const rightValue = parseStrictDecimal3(right.value, "Right ApproxRatio value");
  const tolerance = parseStrictDecimal3(options.tolerance.value, "Approximate comparison tolerance");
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
// src/complexity/exact.ts
function exactComplexityOfMonzo(monzo) {
  if (monzo.basis.primes.length !== monzo.exponents.length) {
    throw new InvariantViolationError("Monzo exponent vector length must match basis length.");
  }
  let supportSize = 0;
  let maxAbsExponent = 0n;
  let maxNumeratorExponent = 0n;
  let maxDenominatorExponent = 0n;
  for (let i = 0;i < monzo.exponents.length; i += 1) {
    const exponent = monzo.exponents[i];
    if (exponent === undefined) {
      throw new InvariantViolationError("Monzo exponent vector contains an undefined entry.");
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
    throw new InvariantViolationError("Exact complexity is defined only for strictly positive intervals.");
  }
  const { monzo } = toMonzoAutoBasis(ratio);
  return exactComplexityOfMonzo(monzo);
}

// src/ji/classify.ts
function removeFactorsOfTwo(n) {
  while (n % 2n === 0n) {
    n /= 2n;
  }
  return n;
}
function oddLimitOfBigRational(x) {
  if (x.num <= 0n) {
    throw new InvariantViolationError("Odd limit is defined only for strictly positive intervals.");
  }
  const absNum = x.num < 0n ? -x.num : x.num;
  const absDen = x.den < 0n ? -x.den : x.den;
  const oddNum = removeFactorsOfTwo(absNum);
  const oddDen = removeFactorsOfTwo(absDen);
  return oddNum >= oddDen ? oddNum : oddDen;
}
function ensurePositiveInterval(x) {
  if (x.num <= 0n) {
    throw new InvariantViolationError("Classification is defined only for strictly positive intervals.");
  }
}
function primesUsedByRatio(x) {
  const numeratorFactors = factorInteger(x.num);
  const denominatorFactors = factorInteger(x.den);
  const primeSet = new Set;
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
  if (largest === undefined) {
    throw new InvariantViolationError("Prime limit calculation failed.");
  }
  return largest;
}
function isInPrimeSubgroup(x, subgroup) {
  ensurePositiveInterval(x);
  const canonicalSubgroup = createPrimeBasis(subgroup.primes);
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
function classifyJiIntervalInSubgroup(x, subgroup) {
  const base = classifyJiInterval(x);
  return {
    ...base,
    inSubgroup: isInPrimeSubgroup(x, subgroup)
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
function canonicalSubgroupOrUndefined(subgroup) {
  if (subgroup === undefined) {
    return;
  }
  return createPrimeBasis(subgroup.primes);
}
function passesConstraints(interval, constraints, subgroup) {
  if (constraints.maxNumerator !== undefined && interval.num > constraints.maxNumerator) {
    return false;
  }
  if (constraints.maxDenominator !== undefined && interval.den > constraints.maxDenominator) {
    return false;
  }
  if (constraints.maxOddLimit !== undefined) {
    if (oddLimitOfBigRational(interval) > constraints.maxOddLimit) {
      return false;
    }
  }
  if (constraints.maxPrimeLimit !== undefined) {
    if (primeLimitOfBigRational(interval) > constraints.maxPrimeLimit) {
      return false;
    }
  }
  if (subgroup !== undefined && !isInPrimeSubgroup(interval, subgroup)) {
    return false;
  }
  return true;
}
function generateJiIntervals(constraints) {
  assertPositiveBound("searchMaxNumerator", constraints.searchMaxNumerator);
  assertPositiveBound("searchMaxDenominator", constraints.searchMaxDenominator);
  if (constraints.maxNumerator !== undefined) {
    assertPositiveBound("maxNumerator", constraints.maxNumerator);
  }
  if (constraints.maxDenominator !== undefined) {
    assertPositiveBound("maxDenominator", constraints.maxDenominator);
  }
  if (constraints.maxOddLimit !== undefined) {
    assertPositiveBound("maxOddLimit", constraints.maxOddLimit);
  }
  if (constraints.maxPrimeLimit !== undefined) {
    assertPositiveBound("maxPrimeLimit", constraints.maxPrimeLimit);
  }
  const subgroup = canonicalSubgroupOrUndefined(constraints.subgroup);
  const candidates = [];
  for (let num = 1n;num <= constraints.searchMaxNumerator; num += 1n) {
    for (let den = 1n;den <= constraints.searchMaxDenominator; den += 1n) {
      const reduced = BigRational.from(num, den);
      if (passesConstraints(reduced, constraints, subgroup)) {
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
  return canonicalizeIntervalExpr(makeMulExpr([expr, makePowExpr(period, shift)]));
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
    throw new InvariantViolationError("Period reduction requires a period strictly greater than 1/1.");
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
  return createSymbolicPeriodClass(canonicalPeriod, makeRationalExpr(representativeRatio), shift);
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
  const periodOrder = compareLexicographic2(intervalExprStructuralKey(left.period), intervalExprStructuralKey(right.period));
  if (periodOrder !== 0) {
    return periodOrder;
  }
  const representativeOrder = compareLexicographic2(intervalExprStructuralKey(left.representative), intervalExprStructuralKey(right.representative));
  if (representativeOrder !== 0) {
    return representativeOrder;
  }
  return compareBigInt(left.shift, right.shift);
}
// src/generators/iterate.ts
function iterateGenerator(request) {
  if (request.steps < 1n) {
    throw new InvariantViolationError("Generator iteration requires steps >= 1.");
  }
  const generator = canonicalizeIntervalExpr(request.generator);
  const start = canonicalizeIntervalExpr(request.start);
  evaluateIntervalExprExactly(generator);
  evaluateIntervalExprExactly(start);
  const states = [];
  for (let step = 0n;step < request.steps; step += 1n) {
    const value = step === 0n ? start : canonicalizeIntervalExpr(makeMulExpr([start, makePowExpr(generator, step)]));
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
  const periodClass = reduceExactIntervalExprToPeriodClass(makeRationalExpr(BigRational.from(1n, 1n)), input.period);
  const dedup = new Map;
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
    throw new InvariantViolationError("Generator stack produced no members after filtering.");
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
    ...input.includeUnison !== undefined ? { includeUnison: input.includeUnison } : {},
    ...input.order !== undefined ? { order: input.order } : {}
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
  const dedup = new Map;
  const periodClass = reduceExactIntervalExprToPeriodClass(makeRationalExpr(BigRational.from(1n, 1n)), input.period);
  if (includeUnison) {
    const unison = reduceExactIntervalExprToPeriodClass(makeRationalExpr(BigRational.from(1n, 1n)), input.period);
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
    throw new InvariantViolationError("Scale construction from intervals produced no members.");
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
  const dedup = new Map;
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
    throw new InvariantViolationError("Scale step-pattern analysis requires a period strictly greater than 1/1.");
  }
  const membersAscending = normalizeScaleMembersExact(scale);
  const cyclicSteps = [];
  for (let index = 0;index < membersAscending.length; index += 1) {
    const left = membersAscending[index];
    if (left === undefined) {
      throw new InvariantViolationError("Scale step-pattern analysis encountered an undefined member.");
    }
    let stepSize;
    if (index + 1 < membersAscending.length) {
      const right = membersAscending[index + 1];
      if (right === undefined) {
        throw new InvariantViolationError("Scale step-pattern analysis encountered an undefined adjacent member.");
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
  const distinct = new Map;
  for (const step of cyclicSteps) {
    distinct.set(step.size.toFractionString(), step.size);
  }
  const distinctStepSizesDesc = [...distinct.values()].sort((left, right) => compareBigRationalDescending(left, right));
  return {
    period,
    membersAscending,
    cyclicSteps,
    distinctStepSizesDesc
  };
}
function countStepSizes(pattern) {
  const counts = new Map;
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
    throw new InvariantViolationError("MV2 notation requires at least one non-zero step count.");
  }
  return `${largeCount.toString()}L ${smallCount.toString()}s`;
}
// src/scales/pattern/canonicalize.ts
function parseNotationToken(token) {
  const match = /^([+-]?\d+)([a-zA-Z])$/.exec(token);
  if (match === null) {
    throw new InvariantViolationError("MV2 notation token must be an integer count followed by L or s.");
  }
  const countRaw = match[1];
  const labelRaw = match[2];
  if (countRaw === undefined || labelRaw === undefined) {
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
  if (largeRaw === undefined || smallRaw === undefined) {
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
  if (count === undefined) {
    throw new InvariantViolationError(`MV2 analysis failed to resolve ${label} step count.`);
  }
  return count;
}
function legacyPeriodicMos(pattern){
 const steps=pattern.cyclicSteps,n=steps.length;
 if(n<2||pattern.distinctStepSizesDesc.length!==2)return false;
 const large=pattern.distinctStepSizesDesc[0],bits=steps.map(s=>s.size.eq(large)?1:0);
 for(let k=1;k<n;k++){let c=bits.slice(0,k).reduce((a,b)=>a+b,0),lo=c,hi=c;
  for(let i=1;i<n;i++){c+=bits[(i+k-1)%n]-bits[i-1];lo=Math.min(lo,c);hi=Math.max(hi,c);if(hi-lo>1)return false;}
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
    if (largeStep === undefined) {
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
    if (largeStep === undefined || smallStep === undefined) {
      throw new InvariantViolationError("MV2 analysis failed to resolve both step classes.");
    }
    const largeCount = requireStepCount(counts, largeStep, "large");
    const smallCount = requireStepCount(counts, smallStep, "small");
    return {
      isMv2: true,
      isMos: legacyPeriodicMos(pattern),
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
  for (let index = 0;index < labels.length; index += 1) {
    const label = labels[index];
    if (label === undefined) {
      throw new InvariantViolationError("MV3 analysis failed to resolve an MV3 label.");
    }
    const size = pattern.distinctStepSizesDesc[index];
    if (size === undefined) {
      throw new InvariantViolationError("MV3 analysis failed to resolve all three step classes.");
    }
    const count = counts.get(size.toFractionString());
    if (count === undefined) {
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
  for (let genericDistance = 1;genericDistance < members.length; genericDistance += 1) {
    const specific = new Map;
    for (let start = 0;start < members.length; start += 1) {
      const startValue = members[start];
      if (startValue === undefined) {
        throw new InvariantViolationError("Constant-structure analysis encountered an undefined scale member.");
      }
      const rawEndIndex = start + genericDistance;
      let interval;
      if (rawEndIndex < members.length) {
        const endValue = members[rawEndIndex];
        if (endValue === undefined) {
          throw new InvariantViolationError("Constant-structure analysis encountered an undefined target member.");
        }
        interval = endValue.div(startValue);
      } else {
        const wrappedIndex = rawEndIndex % members.length;
        const wrappedValue = members[wrappedIndex];
        if (wrappedValue === undefined) {
          throw new InvariantViolationError("Constant-structure analysis encountered an undefined wrapped member.");
        }
        interval = wrappedValue.mul(period).div(startValue);
      }
      specific.set(interval.toFractionString(), interval);
    }
    const specificIntervalsAsc = [...specific.values()].sort((left, right) => compareBigRationalAscending2(left, right));
    byDistance.push({
      genericDistance: BigInt(genericDistance),
      distinctSpecificIntervalCount: specific.size,
      specificIntervalsAsc
    });
  }
  const seenSpecific = new Set();
  const isConstantStructure = byDistance.every(summary => summary.specificIntervalsAsc.every(interval => {
    const key = interval.toFractionString();
    if (seenSpecific.has(key)) return false;
    seenSpecific.add(key);
    return true;
  }));
  return {
    isConstantStructure,
    cardinality,
    byDistance
  };
}
function isConstantStructure(scale) {
  return analyzeConstantStructure(scale).isConstantStructure;
}
export {
  BigRational,
  InvariantViolationError,
  NonExactOperationError,
  analyzeConstantStructure,
  analyzeMv2,
  analyzeMv3,
  applyPeriodShift,
  buildExactScaleStepPattern,
  buildGeneratorStack,
  buildScaleFromGenerator,
  buildScaleFromIntervals,
  canonicalizeExactIntervalSet,
  canonicalizeIntervalExpr,
  canonicalizeJiIntervalSet,
  canonicalizeMv2NotationString,
  canonicalizeMv2StepCounts,
  canonicalizeSymbolicPeriodClass,
  classifyJiInterval,
  classifyJiIntervalInSubgroup,
  compareApproxRatios,
  compareIntervalExprStructural,
  compareSymbolicPeriodClass,
  convertIntervalNotation,
  countStepSizes,
  createMonzo,
  createPrimeBasis,
  createSymbolicPeriodClass,
  edStepToRationalExact,
  equalIntervalExpr,
  evaluateIntervalExprApproximately,
  evaluateIntervalExprExactly,
  evaluateIntervalExprExactlyOrThrow,
  evaluateToCents,
  evaluateToDecimalRatio,
  exactComplexityOfBigRational,
  exactComplexityOfMonzo,
  extendPrimeBasis,
  factorInteger,
  fitNearestEdStep,
  fitRationalApproximation,
  formatApproxNumber,
  formatCanonicalMv2Notation,
  formatNotation,
  formatNotationDetailed,
  fromMonzoInBasis,
  fromSparseMonzo,
  generateJiIntervals,
  hasPrimeInBasis,
  hashMonzo,
  indexOfPrimeInBasis,
  intervalExprStructuralKey,
  intervalStructuralKey,
  isConstantStructure,
  isEdStepExactlyConvertible,
  isInPrimeSubgroup,
  isIntervalExpr,
  isIntervalExprExactlyEvaluable,
  isMv2,
  isMv3,
  isPrimeBigInt,
  iterateGenerator,
  jiIntervalStructuralKey,
  makeEdStepExpr,
  makeMulExpr,
  makePowExpr,
  makeRationalExpr,
  nextPrimeAfter,
  oddLimitOfBigRational,
  parseCents,
  parseDecimalRatio,
  parseFraction,
  parseMv2Notation,
  parseNotation,
  parseNotationAuto,
  primeLimitOfBigRational,
  primesUpTo,
  ratioToApproxNumber,
  reduceExactIntervalExprToPeriodClass,
  stableHashIntervalExpr,
  stableHashMonzoShape,
  stableHashString,
  toMonzoAutoBasis,
  toMonzoInBasis,
  toMonzoWithExtendedBasis,
  toSparseMonzo,
  validateUniversalFormatOptions
};

// src/convert/continuousPitch.ts

/** Numerical workstation pitch in cents above 1 Hz. Not a musical tonic. */

function continuousFinite(value, label) {
  if (!Number.isFinite(value)) {
    throw new InvariantViolationError(label + ' must be finite.');
  }
  return value;
}

function continuousPositive(value, label) {
  continuousFinite(value, label);
  if (value <= 0) {
    throw new InvariantViolationError(label + ' must be positive.');
  }
  return value;
}

function continuousIndex(value) {
  if (!Number.isSafeInteger(value)) {
    throw new InvariantViolationError('Period index exceeds safe integer range.');
  }
  return value === 0 ? 0 : value;
}

/** Approximate conversion; exact ratio operations remain in the symbolic core. */
export function ratioToCents(ratio) {
  return 1200 * Math.log2(continuousPositive(ratio, 'Ratio'));
}

export function centsToRatio(cents) {
  return continuousPositive(2 ** (continuousFinite(cents, 'Cents') / 1200), 'Evaluated ratio');
}

export function hzToPitch(hz) {
  return ratioToCents(continuousPositive(hz, 'Frequency'));
}

export function pitchToHz(pitch) {
  return centsToRatio(pitch);
}

export function intervalBetween(fromPitch, toPitch) {
  return continuousFinite(
    continuousFinite(toPitch, 'Target pitch') - continuousFinite(fromPitch, 'Source pitch'),
    'Interval',
  );
}

export function transpose(pitch, cents) {
  return continuousFinite(
    continuousFinite(pitch, 'Pitch') + continuousFinite(cents, 'Interval'),
    'Transposed pitch',
  );
}

export function hzToRelativePitch(hz, rootHz) {
  return intervalBetween(hzToPitch(rootHz), hzToPitch(hz));
}

export function relativePitchToHz(cents, rootHz) {
  return pitchToHz(transpose(hzToPitch(rootHz), cents));
}

/** Linear in logarithmic pitch; exponential in frequency. No extrapolation. */
export function interpolatePitch(from, to, fraction) {
  continuousFinite(from, 'Source pitch');
  continuousFinite(to, 'Target pitch');
  continuousFinite(fraction, 'Interpolation fraction');
  if (fraction < 0 || fraction > 1) {
    throw new InvariantViolationError('Interpolation fraction must be in [0, 1].');
  }
  return continuousFinite(from * (1 - fraction) + to * fraction, 'Interpolated pitch');
}

/** All period operations use positive period cents, never a mandatory octave. */
export function periodPitch(rootPitch, periodCents, index) {
  continuousPositive(periodCents, 'Period');
  return transpose(rootPitch, continuousIndex(index) * periodCents);
}

/** Returns the root-relative representative in [0, periodCents). */
export function reduceToPeriod(pitch, rootPitch, periodCents) {
  continuousPositive(periodCents, 'Period');
  const remainder = intervalBetween(rootPitch, pitch) % periodCents;
  const result = remainder < 0 ? remainder + periodCents : remainder;
  return result === 0 || result === periodCents ? 0 : result;
}

/** Nearest repeated root in cents; an exact midpoint chooses the higher index. */
export function nearestPeriodPitch(pitch, rootPitch, periodCents) {
  continuousPositive(periodCents, 'Period');
  const index = continuousIndex(Math.round(intervalBetween(rootPitch, pitch) / periodCents));
  return { index, pitch: periodPitch(rootPitch, periodCents, index) };
}

/**
 * Ascending guides within inclusive bounds. Rejects oversized requests instead
 * of allocating unbounded arrays or silently dropping guides.
 */
export function periodGuidesInRange(
  minPitch,
  maxPitch,
  rootPitch,
  periodCents,
  maxGuides = 4096,
) {
  continuousPositive(periodCents, 'Period');
  continuousFinite(rootPitch, 'Root pitch');
  if (intervalBetween(minPitch, maxPitch) < 0) {
    throw new InvariantViolationError('Pitch range must be ordered.');
  }
  if (!Number.isSafeInteger(maxGuides) || maxGuides < 1 || maxGuides > 100000) {
    throw new InvariantViolationError('Guide limit must be an integer in [1, 100000].');
  }
  // Check the adjacent candidate too: division may round at exact boundaries.
  let first = continuousIndex(Math.floor(intervalBetween(rootPitch, minPitch) / periodCents));
  let last = continuousIndex(Math.ceil(intervalBetween(rootPitch, maxPitch) / periodCents));
  if (periodPitch(rootPitch, periodCents, first) < minPitch) first = continuousIndex(first + 1);
  if (periodPitch(rootPitch, periodCents, last) > maxPitch) last = continuousIndex(last - 1);
  if (last < first) return [];
  const count = last - first + 1;
  if (!Number.isSafeInteger(count) || count > maxGuides) {
    throw new InvariantViolationError('Requested period guides exceed the guide limit.');
  }
  const guides = [];
  let previous = -Infinity;
  for (let i = 0; i < count; i += 1) {
    const index = continuousIndex(first + i);
    const pitch = periodPitch(rootPitch, periodCents, index);
    if (pitch < minPitch || pitch > maxPitch || pitch <= previous) {
      throw new InvariantViolationError('Period guides cannot be represented at this precision.');
    }
    guides.push({ index, pitch });
    previous = pitch;
  }
  return guides;
}

// src/core/intervalValue.ts — exact interval value algebra
// Exact positive real values generated by rational bases to rational powers.
// The legacy expression AST and its structural equality remain independent.

export const INTERVAL_VALUE_LIMITS=Object.freeze({inputBits:4096,exponentBits:256,depth:64,nodes:2048,terms:256,factorWork:100000,expandedBits:65536});
const ivValues=new WeakSet();
// Synchronous, document-scoped accounting for persistence reconstruction.
// Local constructor limits remain in force. No asynchronous work may escape.
export const SYMBOLIC_DOCUMENT_LIMITS=Object.freeze({keys:16384,terms:131072,keyChars:8388608,factorWork:2000000,comparisons:1000000,expandedBits:134217728,latticeWork:4000000,termWork:4000000});
let symbolicBudget=null;
export function withSymbolicDocumentBudget(operation){
 if(symbolicBudget||typeof operation!=='function')ivFail('invalid or nested document budget.');
 symbolicBudget={work:{factorWork:0,comparisons:0,expandedBits:0,latticeWork:0,termWork:0},keys:new Set(),terms:0,chars:0,proven:new Set()};
 try{const result=operation();if(result&&typeof result.then==='function')ivFail('document budget must be synchronous.');return result;}
 finally{symbolicBudget=null;}
}
export function chargeSymbolicDocumentWork(kind,cost){
 if(!symbolicBudget)return;
 if(!Number.isSafeInteger(cost)||cost<0||!Object.prototype.hasOwnProperty.call(symbolicBudget.work,kind))ivFail('invalid document work charge.');
 if((symbolicBudget.work[kind]+=cost)>SYMBOLIC_DOCUMENT_LIMITS[kind])ivFail('document '+kind+' budget exceeded.');
}
function ivDocumentKey(key,count){
 const b=symbolicBudget;if(!b||b.keys.has(key))return;
 if(b.keys.size>=SYMBOLIC_DOCUMENT_LIMITS.keys||(b.terms+=count)>SYMBOLIC_DOCUMENT_LIMITS.terms||(b.chars+=key.length)>SYMBOLIC_DOCUMENT_LIMITS.keyChars)ivFail('document interval key budget exceeded.');
 b.keys.add(key);
}

function ivFail(message){throw new InvariantViolationError('Interval value: '+message);}
function ivBits(n){return (n<0n?-n:n).toString(2).length;}
function ivInt(n,limit){
 if(typeof n!=='bigint'||ivBits(n)>limit)ivFail('integer size limit exceeded or invalid integer.');
}
function ivRat(r,limit){
 if(!(r instanceof BigRational))ivFail('expected BigRational.');
 ivInt(r.num,limit);ivInt(r.den,limit);
 if(r.den<=0n)ivFail('invalid denominator.');
}
function ivExponent(e){ivRat(e,INTERVAL_VALUE_LIMITS.exponentBits);return e;}
function ivPut(out,p,e){
 chargeSymbolicDocumentWork('termWork',1);
 const sum=ivExponent((out.get(p)??BigRational.from(0n)).add(e));
 if(sum.num===0n)out.delete(p);
 else out.set(p,sum);
 if(out.size>INTERVAL_VALUE_LIMITS.terms)ivFail('term limit exceeded.');
}
function ivFinish(out){
 const terms=Array.from(out,([prime,exponent])=>{
  const e=BigRational.from(exponent.num,exponent.den);Object.freeze(e);
  return Object.freeze({prime,exponent:e});
 }).sort((a,b)=>a.prime<b.prime?-1:a.prime>b.prime?1:0);
 const result=Object.freeze({terms:Object.freeze(terms)});ivValues.add(result);return result;
}
function ivCheck(v){
 if(!ivValues.has(v))ivFail('expected a normalized value from this module.');
 return v;
}
function ivFactor(n,weight,out,budget){
 // Deterministic trial division with one shared budget across the entire AST.
 // Never accept a probable prime as a proof of exact value identity.
 const tick=()=>{chargeSymbolicDocumentWork('factorWork',1);if(++budget.work>INTERVAL_VALUE_LIMITS.factorWork)ivFail('factorization work limit exceeded.');};
 let d=2n;
 while(d*d<=n){
  tick();
  let k=0n;
  while(n%d===0n){tick();n/=d;k++;}
  if(k)ivPut(out,d,ivExponent(weight.mul(BigRational.from(k))));
  d=d===2n?3n:d+2n;
 }
 if(n>1n)ivPut(out,n,weight);
}
function ivVisit(expr,weight,out,budget,depth){
 if(depth>INTERVAL_VALUE_LIMITS.depth||++budget.nodes>INTERVAL_VALUE_LIMITS.nodes)ivFail('expression depth or node limit exceeded.');
 if(!expr||typeof expr!=='object')ivFail('invalid expression.');
 if(expr.kind==='rational'||expr.kind==='edStep'){
  const r=expr.kind==='rational'?expr.value:expr.period;
  ivRat(r,INTERVAL_VALUE_LIMITS.inputBits);
  if(r.num<=0n)ivFail('ratio must be positive.');
  let w=weight;
  if(expr.kind==='edStep'){
   ivInt(expr.steps,INTERVAL_VALUE_LIMITS.exponentBits);ivInt(expr.divisions,INTERVAL_VALUE_LIMITS.exponentBits);
   if(expr.divisions<=0n||r.num===r.den)ivFail('invalid ED expression.');
   w=ivExponent(weight.mul(BigRational.from(expr.steps,expr.divisions)));
  }
  if(w.num!==0n){ivFactor(r.num,w,out,budget);ivFactor(r.den,w.neg(),out,budget);}
 }else if(expr.kind==='mul'){
  if(!Array.isArray(expr.factors)||!expr.factors.length||expr.factors.length>INTERVAL_VALUE_LIMITS.nodes-budget.nodes)ivFail('invalid product or node limit exceeded.');
  for(const f of expr.factors)ivVisit(f,weight,out,budget,depth+1);
 }else if(expr.kind==='pow'){
  ivInt(expr.exponent,INTERVAL_VALUE_LIMITS.exponentBits);
  if(expr.exponent===0n)ivFail('legacy AST power must be nonzero.');
  ivVisit(expr.base,ivExponent(weight.mul(BigRational.from(expr.exponent))),out,budget,depth+1);
 }else ivFail('unsupported expression kind.');
}
export function normalizeIntervalValue(expr){
 const out=new Map();
 ivVisit(expr,BigRational.from(1n),out,{work:0,nodes:0},0);
 return ivFinish(out);
}
export function intervalValueKey(value){
 const terms=ivCheck(value).terms;
 chargeSymbolicDocumentWork('termWork',terms.length);
 return terms.map(t=>t.prime.toString()+':'+t.exponent.toFractionString()).join(';');
}
export function equalIntervalValues(a,b){
 return intervalValueKey(a)===intervalValueKey(b);
}
export function composeIntervalValues(a,b){
 const out=new Map();
 for(const v of [ivCheck(a),ivCheck(b)])for(const t of v.terms)ivPut(out,t.prime,t.exponent);
 return ivFinish(out);
}
export function powerIntervalValue(value,exponent){
 ivExponent(exponent);const out=new Map();
 for(const t of ivCheck(value).terms)ivPut(out,t.prime,ivExponent(t.exponent.mul(exponent)));
 return ivFinish(out);
}
export function invertIntervalValue(value){
 return powerIntervalValue(value,BigRational.from(-1n));
}
export function divideIntervalValues(a,b){
 return composeIntervalValues(a,invertIntervalValue(b));
}
function ivExpand(value,denominator){
 // Preflight the sum of conservative integer bit-size bounds before any power.
 let bits=0n;
 const powers=ivCheck(value).terms.map(t=>{
  const e=t.exponent;
  if(denominator%e.den!==0n)throw new NonExactOperationError('Interval value is not rational.');
  const k=e.num*(denominator/e.den);
  bits+=BigInt(ivBits(t.prime))*(k<0n?-k:k);
  if(bits>BigInt(INTERVAL_VALUE_LIMITS.expandedBits))ivFail('expanded integer size limit exceeded.');
  return {prime:t.prime,k};
 });
 chargeSymbolicDocumentWork('expandedBits',Number(bits));
 let num=1n,den=1n;
 for(const {prime,k} of powers){
  if(k>0n)num*=prime**k;else den*=prime**(-k);
 }
 return BigRational.from(num,den);
}
export function intervalValueToRational(value){
 return ivExpand(value,1n);
}
function ivGcd(a,b){while(b){const r=a%b;a=b;b=r;}return a;}
export function compareIntervalValues(a,b){
 chargeSymbolicDocumentWork('comparisons',1);
 if(equalIntervalValues(a,b))return 0;
 const q=divideIntervalValues(a,b);let common=1n;
 for(const t of q.terms){
  common=common/ivGcd(common,t.exponent.den)*t.exponent.den;
  ivInt(common,INTERVAL_VALUE_LIMITS.exponentBits);
 }
 // Raising to a common positive denominator preserves strict order.
 return ivExpand(q,common).cmp(BigRational.from(1n));
}
export function evaluateIntervalValueCents(value){
 // Explicit binary64 approximation. Neumaier compensated summation reduces
 // cancellation; heuristic rejection of ill-conditioned results is NOT a
 // rigorous error certificate. Exact ordering never uses this path.
 let sum=0,correction=0,magnitude=0;
 const v=ivCheck(value);
 chargeSymbolicDocumentWork('termWork',v.terms.length);
 for(const t of v.terms){
  const term=Number(t.exponent.num)/Number(t.exponent.den)*Math.log2(Number(t.prime));
  const next=sum+term;
  correction+=Math.abs(sum)>=Math.abs(term)?(sum-next)+term:(term-next)+sum;
  sum=next;magnitude+=Math.abs(term);
 }
 const log=sum+correction,cents=1200*log;
 if(!Number.isFinite(cents)||v.terms.length&&Math.abs(log)<=64*Number.EPSILON*magnitude)ivFail('numerical evaluation loses precision.');
 return cents===0?0:cents;
}
export function evaluateIntervalValueRatio(value){
 const cents=evaluateIntervalValueCents(value),ratio=2**(cents/1200);
 if(!Number.isFinite(ratio)||ratio<=0||ratio===1&&cents!==0)ivFail('ratio outside numerical range or precision.');
 return ratio;
}


// Canonical value codec: share prime proofs and factor budget across a batch.
export function parseIntervalValueKeys(keys){
 if(!Array.isArray(keys)||keys.length>513)ivFail('value key batch limit exceeded.');
 const budget={work:0,nodes:0},proven=symbolicBudget?.proven??new Set(),values=[];
 let total=0,chars=0;
 for(const key of keys){
  if(typeof key!=='string'||(chars+=key.length)>1048576)ivFail('value key text limit exceeded.');
  const out=new Map();
  const parts=key===''?[]:key.split(';');
  if(parts.length>INTERVAL_VALUE_LIMITS.terms||(total+=parts.length)>4096)ivFail('value key term limit exceeded.');
  ivDocumentKey(key,parts.length);
  let previous=1n;
  for(const part of parts){
   const match=/^([1-9][0-9]{0,1233}):(-?[1-9][0-9]{0,77})\/([1-9][0-9]{0,77})$/.exec(part);
   if(!match)ivFail('invalid canonical value key.');
   const p=BigInt(match[1]),n=BigInt(match[2]),d=BigInt(match[3]);
   ivInt(p,INTERVAL_VALUE_LIMITS.inputBits);
   const e=ivExponent(BigRational.from(n,d));
   if(p<=previous||e.num!==n||e.den!==d)ivFail('noncanonical value key.');
   previous=p;
   if(!proven.has(p)){
    const proof=new Map();ivFactor(p,BigRational.from(1n),proof,budget);
    if(proof.size!==1||proof.get(p)?.num!==1n)ivFail('value key base is not prime.');
    proven.add(p);
   }
   ivPut(out,p,e);
  }
  values.push(ivFinish(out));
 }
 return Object.freeze(values);
}
export function parseIntervalValueKey(key){
 return parseIntervalValueKeys([key])[0];
}
// Batch normalization for inventories: no per-member reset of expensive work.
export function normalizeIntervalValues(expressions){
 if(!Array.isArray(expressions)||expressions.length>513)ivFail('normalization batch limit exceeded.');
 const budget={work:0,nodes:0};let total=0;
 const values=Array.from(expressions,expr=>{
  const out=new Map();ivVisit(expr,BigRational.from(1n),out,budget,0);
  if((total+=out.size)>4096)ivFail('normalization batch term limit exceeded.');
  return ivFinish(out);
 });
 return Object.freeze(values);
}

// Pure exact tuning inventory. No scale, event, transport or UI semantics.

export const TUNING_REFERENCE_LIMITS=Object.freeze({members:512,terms:4096,positions:512,index:1000000,comparisons:8192,text:1048576});
export const TUNING_REFERENCE_FORMAT='xen-tuning-reference-v1';
const trKnown=new WeakSet();
const trOne=normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
function trFail(msg){throw new InvariantViolationError('Tuning reference: '+msg);}
function trRecord(o,required,optional=[]){
 if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!required.includes(k)&&!optional.includes(k))||required.some(k=>!Object.prototype.hasOwnProperty.call(o,k)))trFail('invalid record fields.');
}
function trId(id){
 if(typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id))trFail('invalid identity.');
 return id;
}
function trLabel(label){
 if(typeof label!=='string'||label.length>256)trFail('invalid label.');
 return label;
}
function trIndex(i){
 if(typeof i!=='bigint'||i < -BigInt(TUNING_REFERENCE_LIMITS.index)||i>BigInt(TUNING_REFERENCE_LIMITS.index))trFail('period index limit exceeded.');
 return i;
}
function trCheck(t){
 if(!trKnown.has(t))trFail('expected validated tuning reference.');
 return t;
}
function trPeriod(p){
 if(compareIntervalValues(p,trOne)<=0)trFail('period must exceed unison.');
 return p;
}
// Exact proportional log coordinates are common in ED and generator tuning.
// Return a rational exponent only if the complete vectors are proportional.
function trProportional(value,period){
 intervalValueKey(value);intervalValueKey(period);
 if(value.terms.length===0)return BigRational.from(0n);
 if(value.terms.length!==period.terms.length)return null;
 const first=period.terms[0],vfirst=value.terms[0];
 if(first.prime!==vfirst.prime)return null;
 const q=vfirst.exponent.div(first.exponent);
 for(let i=0;i<period.terms.length;i++){
  const p=period.terms[i],v=value.terms[i];
  if(p.prime!==v.prime||!p.exponent.mul(q).eq(v.exponent))return null;
 }
 return q;
}
function trFloor(q){const n=q.num/q.den;return q.num<0n&&q.num%q.den!==0n?n-1n:n;}
// Unique value = period^index * remainder, 1 <= remainder < period.
// No float-derived floor. Exponential bracket then integer binary search.
export function reduceIntervalValueToPeriod(value,period){
 trPeriod(period);intervalValueKey(value);
 const q=trProportional(value,period);
 let index;
 const power=(i)=>powerIntervalValue(period,BigRational.from(trIndex(i)));
 if(q!==null)index=trIndex(trFloor(q));
 else{
  const cmp=(i)=>compareIntervalValues(value,power(i));
  let lo=0n,hi=0n;
  const limit=BigInt(TUNING_REFERENCE_LIMITS.index);
  if(compareIntervalValues(value,trOne)>=0){
   hi=1n;
   while(cmp(hi)>=0){
    lo=hi;if(hi===limit){
     // Test the exclusive upper bound without generating an allowed position.
     if(compareIntervalValues(value,powerIntervalValue(period,BigRational.from(limit+1n)))>=0)trFail('period index limit exceeded.');
     return Object.freeze({index:lo,remainder:divideIntervalValues(value,power(lo))});
    }
    hi=hi*2n>limit?limit:hi*2n;
   }
  }else{
   lo=-1n;
   while(cmp(lo)<0){hi=lo;if(lo===-limit)trFail('period index limit exceeded.');lo=lo*2n < -limit?-limit:lo*2n;}
  }
  while(hi-lo>1n){const mid=lo+(hi-lo)/2n;if(cmp(mid)>=0)lo=mid;else hi=mid;}
  index=trIndex(lo);
 }
 return Object.freeze({index,remainder:divideIntervalValues(value,power(index))});
}
export function createTuningReference(spec){
 trRecord(spec,['id','rootHz','period','members']);
 const id=trId(spec.id),rootHz=spec.rootHz,period=spec.period;
 if(!Number.isFinite(rootHz)||rootHz<=0)trFail('reference frequency must be finite and positive.');
 if(period!==null)trPeriod(period);
 if(!Array.isArray(spec.members)||!spec.members.length||spec.members.length>TUNING_REFERENCE_LIMITS.members)trFail('member count limit or empty inventory.');
 const ids=new Set();let terms=period?.terms.length??0,comparisons=0;
 const cmp=(a,b)=>{if(++comparisons>TUNING_REFERENCE_LIMITS.comparisons)trFail('comparison work limit exceeded.');return compareIntervalValues(a,b);};
 const members=Array.from(spec.members,m=>{
  trRecord(m,['id','interval'],['label']);
  const id=trId(m.id);if(ids.has(id))trFail('duplicate member identity.');ids.add(id);
  intervalValueKey(m.interval);
  if((terms+=m.interval.terms.length)>TUNING_REFERENCE_LIMITS.terms)trFail('aggregate term limit exceeded.');
  if(period!==null&&(cmp(m.interval,trOne)<0||cmp(m.interval,period)>=0))trFail('member outside half-open period.');
  return Object.freeze({id,interval:m.interval,...(Object.prototype.hasOwnProperty.call(m,'label')?{label:trLabel(m.label)}:{})});
 }).sort((a,b)=>cmp(a.interval,b.interval)||(a.id<b.id?-1:a.id>b.id?1:0));
 const result=Object.freeze({format:TUNING_REFERENCE_FORMAT,id,rootHz,period,members:Object.freeze(members)});
 trKnown.add(result);return result;
}
export function createEqualDivisionTuning(spec){
 trRecord(spec,['id','rootHz','period','divisions']);
 const {id,rootHz,period,divisions}=spec;
 trPeriod(period);
 if(!Number.isSafeInteger(divisions)||divisions<1||divisions>TUNING_REFERENCE_LIMITS.members||period.terms.length*divisions+period.terms.length>TUNING_REFERENCE_LIMITS.terms)trFail('division count or aggregate term limit exceeded.');
 return createTuningReference({id,rootHz,period,members:Array.from({length:divisions},(_,k)=>({id:'step-'+k,interval:powerIntervalValue(period,BigRational.from(BigInt(k),BigInt(divisions)))}))});
}
export function createJustIntonationTuning(spec){
 trRecord(spec,['id','rootHz','period','members']);
 if(!Array.isArray(spec.members)||!spec.members.length||spec.members.length>TUNING_REFERENCE_LIMITS.members)trFail('member count limit or empty inventory.');
 const expressions=Array.from(spec.members,m=>{
  trRecord(m,['id','ratio'],['label']);trId(m.id);
  if(!(m.ratio instanceof BigRational))trFail('expected exact rational ratio.');
  return makeRationalExpr(m.ratio);
 });
 if(spec.period!==null){if(!(spec.period instanceof BigRational))trFail('expected exact rational period.');expressions.push(makeRationalExpr(spec.period));}
 const normalized=normalizeIntervalValues(expressions);
 return createTuningReference({id:spec.id,rootHz:spec.rootHz,period:spec.period===null?null:normalized[spec.members.length],members:spec.members.map((m,i)=>({id:m.id,interval:normalized[i],...(Object.prototype.hasOwnProperty.call(m,'label')?{label:trLabel(m.label)}:{})}))});
}
function trPosition(t,pos){
 trRecord(pos,['memberId','periodIndex']);
 const m=t.members.find(v=>v.id===pos.memberId);if(!m)trFail('unknown member identity.');
 const index=trIndex(pos.periodIndex);
 if(t.period===null&&index!==0n)trFail('finite inventory has no repetition.');
 const interval=index===0n?m.interval:composeIntervalValues(m.interval,powerIntervalValue(t.period,BigRational.from(index)));
 return {memberId:m.id,periodIndex:index,interval};
}
// Evaluate a bounded batch in exact acoustic order. Preserve exact aliases,
// reject collapsed or reversed distinct cents/Hz, including cross-period hits.
export function evaluateTuningPositions(input,positions){
 const t=trCheck(input);
 if(!Array.isArray(positions)||positions.length>TUNING_REFERENCE_LIMITS.positions)trFail('position count limit exceeded.');
 let comparisons=0,terms=0;
 const ids=new Set();
 const items=Array.from(positions,pos=>{
  const p=trPosition(t,pos),key=p.memberId+':'+p.periodIndex;
  if(ids.has(key))trFail('duplicate position.');ids.add(key);
  if((terms+=p.interval.terms.length)>TUNING_REFERENCE_LIMITS.terms)trFail('aggregate term limit exceeded.');
  return p;
 }).sort((a,b)=>{
  if(++comparisons>TUNING_REFERENCE_LIMITS.comparisons)trFail('comparison work limit exceeded.');
  return compareIntervalValues(a.interval,b.interval)||(a.memberId<b.memberId?-1:a.memberId>b.memberId?1:0)||(a.periodIndex<b.periodIndex?-1:a.periodIndex>b.periodIndex?1:0);
 });
 const result=[];
 let i=0;
 while(i<items.length){
  const first=items[i++],interval=first.interval,relative=evaluateIntervalValueCents(interval);
  const root=hzToPitch(t.rootHz),pitch=transpose(root,relative),hz=intervalValueKey(interval)===''?t.rootHz:pitchToHz(pitch);
  if(relative!==0&&(pitch===root||hz===t.rootHz))trFail('distinct interval collapses at reference precision.');
  const previous=result[result.length-1];
  if(previous&&(!(pitch>previous.pitch)||!(hz>previous.hz)))trFail('distinct pitches collapse or reverse at numerical precision.');
  const members=[first];
  while(i<items.length&&equalIntervalValues(interval,items[i].interval))members.push(items[i++]);
  result.push(Object.freeze({interval,pitch,hz,members:Object.freeze(members.map(m=>Object.freeze({tuningId:t.id,...m,pitch,hz})))}));
 }
 return Object.freeze(result);
}
export function evaluateTuningPosition(t,position){
 return evaluateTuningPositions(t,[position])[0].members[0];
}
export function evaluateTuningInventory(t,periodIndex=0n){
 trCheck(t);trIndex(periodIndex);return evaluateTuningPositions(t,t.members.map(m=>({memberId:m.id,periodIndex})));
}
export function serializeTuningReference(t){
 trCheck(t);
 const json=JSON.stringify({format:TUNING_REFERENCE_FORMAT,id:t.id,rootHz:t.rootHz,period:t.period===null?null:intervalValueKey(t.period),members:t.members.map(m=>({id:m.id,interval:intervalValueKey(m.interval),...(m.label===undefined?{}:{label:m.label})}))});
 if(json.length>TUNING_REFERENCE_LIMITS.text)trFail('serialization text limit exceeded.');
 // Do not emit an inventory whose collective prime proofs exceed the
 // decoder's shared validation budget, even if its values were constructed
 // independently under separate budgets.
 parseIntervalValueKeys([...t.members.map(m=>intervalValueKey(m.interval)),...(t.period===null?[]:[intervalValueKey(t.period)])]);
 return json;
}
export function deserializeTuningReference(json){
 if(typeof json!=='string'||json.length>TUNING_REFERENCE_LIMITS.text)trFail('serialization text limit exceeded.');
 const raw=JSON.parse(json);
 trRecord(raw,['format','id','rootHz','period','members']);
 if(raw.format!==TUNING_REFERENCE_FORMAT||typeof raw.rootHz!=='number'||!Array.isArray(raw.members)||!raw.members.length||raw.members.length>TUNING_REFERENCE_LIMITS.members)trFail('invalid tuning reference schema.');
 const ids=new Set();
 const rows=Array.from(raw.members,m=>{
  trRecord(m,['id','interval'],['label']);const id=trId(m.id);
  if(ids.has(id)||typeof m.interval!=='string')trFail('duplicate identity or invalid interval key.');ids.add(id);
  return {id,interval:m.interval,...(Object.prototype.hasOwnProperty.call(m,'label')?{label:trLabel(m.label)}:{})};
 });
 if(raw.period!==null&&typeof raw.period!=='string')trFail('invalid period key.');
 const keys=rows.map(r=>r.interval);if(raw.period!==null)keys.push(raw.period);
 const values=parseIntervalValueKeys(keys);
 return createTuningReference({id:trId(raw.id),rootHz:raw.rootHz,period:raw.period===null?null:values[rows.length],members:rows.map((r,i)=>({...r,interval:values[i]}))});
}

// src/equaldiv/common.ts — unified division model
// Equal division in three coordinate systems. Direction is relative to
// the starting reference frequency, not the sorted inventory order.

const dvOne=BigRational.from(1n),dvZero=BigRational.from(0n);
const dvUnison=normalizeIntervalValue(makeRationalExpr(dvOne));
export const INTERVAL_DIVISION_LIMITS=Object.freeze({divisions:TUNING_REFERENCE_LIMITS.members,coordinateBits:INTERVAL_VALUE_LIMITS.exponentBits,ratioBits:INTERVAL_VALUE_LIMITS.inputBits});
function dvFail(message){throw new InvariantViolationError('Interval division: '+message);}
function dvRecord(obj,fields){
 if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).length!==fields.length||fields.some(k=>!Object.prototype.hasOwnProperty.call(obj,k)))dvFail('invalid specification fields.');
}
function dvRat(r,bits){
 if(!(r instanceof BigRational)||typeof r.num!=='bigint'||typeof r.den!=='bigint'||r.den<=0n||(r.num<0n?-r.num:r.num).toString(2).length>bits||r.den.toString(2).length>bits)dvFail('rational size limit or invalid rational.');
 return r;
}
function dvCoordinate(t){
 dvRat(t,INTERVAL_DIVISION_LIMITS.coordinateBits);
 if(t.cmp(dvZero)<0||t.cmp(dvOne)>0)dvFail('coordinate outside closed division span.');
 return t;
}
function dvEnd(s){return s.direction==='ascending'?s.span:invertIntervalValue(s.span);}
function dvRationalEnd(s){
 // Reject irrational additive spans explicitly instead of approximating.
 const r=dvRat(intervalValueToRational(s.span),INTERVAL_DIVISION_LIMITS.ratioBits);
 return s.direction==='ascending'?r:r.inv();
}
export function createIntervalDivision(spec){
 dvRecord(spec,['family','span','divisions','direction']);
 if(spec.family!=='ED'&&spec.family!=='OD'&&spec.family!=='UD')dvFail('unsupported family.');
 if(spec.direction!=='ascending'&&spec.direction!=='descending')dvFail('invalid direction.');
 if(!Number.isSafeInteger(spec.divisions)||spec.divisions<1||spec.divisions>INTERVAL_DIVISION_LIMITS.divisions)dvFail('division count limit exceeded.');
 if(compareIntervalValues(spec.span,dvUnison)<=0)dvFail('span must exceed unison.');
 if(spec.family!=='ED')dvRationalEnd(spec);
 return Object.freeze({family:spec.family,span:spec.span,divisions:spec.divisions,direction:spec.direction});
}
function dvRatioAt(family,end,t){
 const r=family==='OD'?dvOne.add(t.mul(end.sub(dvOne))):dvOne.add(t.mul(end.inv().sub(dvOne))).inv();
 return dvRat(r,INTERVAL_DIVISION_LIMITS.ratioBits);
}
function dvAt(s,t){
 if(s.family==='ED')return powerIntervalValue(dvEnd(s),t);
 return normalizeIntervalValue(makeRationalExpr(dvRatioAt(s.family,dvRationalEnd(s),t)));
}
export function intervalAtDivisionCoordinate(spec,coordinate){
 return dvAt(createIntervalDivision(spec),dvCoordinate(coordinate));
}
// Points include both endpoints; array is traversal order, never pitch sorted.
export function buildIntervalDivisionPoints(spec){
 const s=createIntervalDivision(spec),coordinates=Array.from({length:s.divisions+1},(_,k)=>BigRational.from(BigInt(k),BigInt(s.divisions)));
 let values;
 if(s.family==='ED'){
  const end=dvEnd(s);
  if(end.terms.length*coordinates.length>4096)dvFail('aggregate term limit exceeded.');
  values=coordinates.map(t=>powerIntervalValue(end,t));
 }else{
  const end=dvRationalEnd(s),family=s.family;
  // One proof budget for the whole rational progression, including endpoints.
  values=normalizeIntervalValues(coordinates.map(t=>makeRationalExpr(dvRatioAt(family,end,t))));
 }
 return Object.freeze(coordinates.map((coordinate,index)=>{Object.freeze(coordinate);return Object.freeze({index,coordinate,interval:values[index]});}));
}
function dvInSpan(s,value){
 const end=dvEnd(s),ascending=s.direction==='ascending';
 if(compareIntervalValues(value,ascending?dvUnison:end)<0||compareIntervalValues(value,ascending?end:dvUnison)>0)dvFail('interval outside closed division span.');
}
function dvExactCoordinate(s,value){
 dvInSpan(s,value);
 if(s.family==='ED'){
  if(value.terms.length===0)return BigRational.from(0n);
  const end=dvEnd(s);
  if(value.terms.length!==end.terms.length)return null;
  const first=value.terms[0],p=end.terms[0];
  if(first.prime!==p.prime)return null;
  const t=first.exponent.div(p.exponent);
  for(let i=0;i<end.terms.length;i++){
   const a=value.terms[i],b=end.terms[i];
   if(a.prime!==b.prime||!a.exponent.eq(b.exponent.mul(t)))return null;
  }
  return dvCoordinate(t);
 }
 // For rational endpoints the additive inverse coordinate is rational iff
 // the input ratio is rational. Distinguish unsupported from out-of-domain.
 if(value.terms.some(t=>t.exponent.den!==1n))return null;
 const r=dvRat(intervalValueToRational(value),INTERVAL_DIVISION_LIMITS.ratioBits),end=dvRationalEnd(s);
 return dvCoordinate(s.family==='OD'?r.sub(dvOne).div(end.sub(dvOne)):r.inv().sub(dvOne).div(end.inv().sub(dvOne)));
}
export function exactDivisionCoordinate(spec,value){
 const t=dvExactCoordinate(createIntervalDivision(spec),value);
 if(t!==null)Object.freeze(t);
 return t;
}
// Explicit approximate inverse, independent of exact identity. Cents used
// for logarithmic positions; expm1 avoids subtracting two near-unison ratios.
export function approximateDivisionCoordinate(spec,value){
 const s=createIntervalDivision(spec);dvInSpan(s,value);
 if(equalIntervalValues(value,dvUnison))return 0;
 if(equalIntervalValues(value,dvEnd(s)))return 1;
 const a=evaluateIntervalValueCents(value)/1200*Math.LN2,b=evaluateIntervalValueCents(dvEnd(s))/1200*Math.LN2;
 const t=s.family==='ED'?a/b:s.family==='OD'?Math.expm1(a)/Math.expm1(b):Math.expm1(-a)/Math.expm1(-b);
 if(!Number.isFinite(t)||!(t>0&&t<1))dvFail('numerical coordinate outside interior precision.');
 return t;
}
// Preserve traversal coordinate, not degree index, frequency or pitch.
// Null means no rational coordinate in the supported exact algebra.
export function mapIntervalDivisionCoordinate(source,target,value){
 const a=createIntervalDivision(source),b=createIntervalDivision(target),t=dvExactCoordinate(a,value);
 return t===null?null:dvAt(b,t);
}
export function dualIntervalDivision(spec){
 const s=createIntervalDivision(spec);
 return createIntervalDivision({...s,family:s.family==='OD'?'UD':s.family==='UD'?'OD':'ED'});
}
export function reflectIntervalDivisionValue(spec,value){
 const s=createIntervalDivision(spec);dvInSpan(s,value);return divideIntervalValues(dvEnd(s),value);
}
export function refineIntervalDivision(spec,factor){
 const s=createIntervalDivision(spec);
 if(!Number.isSafeInteger(factor)||factor<1||factor>Math.floor(INTERVAL_DIVISION_LIMITS.divisions/s.divisions))dvFail('refinement count limit exceeded.');
 return createIntervalDivision({...s,divisions:s.divisions*factor});
}
export function createIntervalDivisionTuning(spec){
 dvRecord(spec,['id','rootHz','division','repetition']);
 if(spec.repetition!=='finite'&&spec.repetition!=='periodic')dvFail('invalid repetition policy.');
 const s=createIntervalDivision(spec.division),periodic=spec.repetition==='periodic';
 if(!periodic&&s.divisions+1>TUNING_REFERENCE_LIMITS.members)dvFail('finite member count limit exceeded.');
 const points=buildIntervalDivisionPoints(s);
 // Finite keeps the actual signed interval from starting Hz; periodic
 // inventory uses [1,P), with descending interior representatives lifted
 // by one P. Step ID is traversal index, not acoustic sorted index.
 const members=(periodic?points.slice(0,-1):points).map(p=>({
  id:'step-'+p.index,interval:periodic&&s.direction==='descending'&&p.index!==0?composeIntervalValues(p.interval,s.span):p.interval
 }));
 return createTuningReference({id:spec.id,rootHz:spec.rootHz,period:periodic?s.span:null,members});
}
function dvRationalTuning(spec,family){
 dvRecord(spec,['id','rootHz','span','divisions','direction','repetition']);
 const span=normalizeIntervalValue(makeRationalExpr(dvRat(spec.span,INTERVAL_DIVISION_LIMITS.ratioBits)));
 return createIntervalDivisionTuning({id:spec.id,rootHz:spec.rootHz,repetition:spec.repetition,division:{family,span,divisions:spec.divisions,direction:spec.direction}});
}
export function createOtonalDivisionTuning(spec){return dvRationalTuning(spec,'OD');}
export function createUtonalDivisionTuning(spec){return dvRationalTuning(spec,'UD');}

// src/temperament/mapping.ts — bounded integer lattice maps

export const TEMPERAMENT_LIMITS=Object.freeze({dimension:16,ambientPrimes:32,inputBits:128,intermediateBits:512,work:200000,members:512});
function rtFail(message){throw new InvariantViolationError('Temperament: '+message);}
function rtInt(x,bits=TEMPERAMENT_LIMITS.inputBits){
 if(typeof x!=='bigint'||(x<0n?-x:x).toString(2).length>bits)rtFail('integer size limit exceeded or invalid integer.');
 return x;
}
function rtTick(b,cost=1){chargeSymbolicDocumentWork('latticeWork',cost);b.work+=cost;if(b.work>TEMPERAMENT_LIMITS.work)rtFail('integer lattice work limit exceeded.');}
function rtIntermediate(x,b){rtTick(b);return rtInt(x,TEMPERAMENT_LIMITS.intermediateBits);}
function rtIdentity(n){return Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?1n:0n));}
function rtFreezeMatrix(m){return Object.freeze(m.map(row=>Object.freeze([...row])));}
function rtVector(v,n){
 if(!Array.isArray(v)||v.length!==n)rtFail('coordinate dimension mismatch.');
 return Object.freeze(Array.from(v,x=>rtInt(x)));
}
function rtMultiply(m,v,b){
 return m.map(row=>row.reduce((sum,x,i)=>rtIntermediate(sum+rtIntermediate(x*v[i],b),b),0n));
}
function rtDiagonalize(input,n,b){
 const a=input.map(row=>[...row]),m=a.length,u=rtIdentity(m),v=rtIdentity(n),vi=rtIdentity(n);
 const swapRows=(x,y)=>{if(x===y)return;rtTick(b,n+m);for(const z of [a,u]){const tmp=z[x];z[x]=z[y];z[y]=tmp;}};
 const swapCols=(x,y)=>{if(x===y)return;rtTick(b,m+2*n);for(const z of [a,v])for(const row of z){const tmp=row[x];row[x]=row[y];row[y]=tmp;}const tmp=vi[x];vi[x]=vi[y];vi[y]=tmp;};
 const rowAdd=(x,y,q)=>{for(const z of [a,u])for(let j=0;j<z[x].length;j++)z[x][j]=rtIntermediate(z[x][j]+rtIntermediate(q*z[y][j],b),b);};
 const colAdd=(x,y,q)=>{for(const z of [a,v])for(const row of z)row[x]=rtIntermediate(row[x]+rtIntermediate(q*row[y],b),b);
  // V <- V E, therefore V^-1 <- E^-1 V^-1.
  for(let j=0;j<n;j++)vi[y][j]=rtIntermediate(vi[y][j]-rtIntermediate(q*vi[x][j],b),b);
 };
 let k=0;
 for(;k<Math.min(m,n);k++){
  let pivotRow=-1,pivotCol=-1;
  for(let i=k;i<m&&pivotRow<0;i++)for(let j=k;j<n;j++){rtTick(b);if(a[i][j]!==0n){pivotRow=i;pivotCol=j;break;}}
  if(pivotRow<0)break;
  swapRows(k,pivotRow);swapCols(k,pivotCol);
  // Euclidean reduction. Whenever a nonzero remainder occurs the pivot's
  // absolute magnitude strictly decreases; swaps can reintroduce entries.
  while(true){
   rtTick(b);let restart=false;
   for(let i=k+1;i<m;i++)if(a[i][k]!==0n){
    rowAdd(i,k,-(a[i][k]/a[k][k]));
    if(a[i][k]!==0n){swapRows(i,k);restart=true;break;}
   }
   if(restart)continue;
   for(let j=k+1;j<n;j++)if(a[k][j]!==0n){
    colAdd(j,k,-(a[k][j]/a[k][k]));
    if(a[k][j]!==0n){swapCols(j,k);restart=true;break;}
   }
   if(!restart)break;
  }
  if(a[k][k]<0n){for(const z of [a,u])for(let j=0;j<z[k].length;j++)z[k][j]=rtIntermediate(-z[k][j],b);}
 }
 return {diagonal:a,left:u,right:v,rightInverse:vi,rank:k};
}
function rtSolve(d,target,b){
 const y=rtMultiply(d.left,target,b),z=Array(d.right.length).fill(0n);
 for(let i=0;i<y.length;i++){
  if(i>=d.rank){if(y[i]!==0n)return null;}
  else{const p=d.diagonal[i][i];if(y[i]%p!==0n)return null;z[i]=y[i]/p;}
 }
 return Object.freeze(rtMultiply(d.right,z,b).map(x=>rtInt(x)));
}
function rtIndex(d,b){
 let result=1n;for(let i=0;i<d.rank;i++)result=rtIntermediate(result*d.diagonal[i][i],b);return result;
}

const rtSubgroups=new WeakMap(),rtMappings=new WeakMap(),rtTunings=new WeakSet();
function rtSubgroupData(s){const d=rtSubgroups.get(s);if(!d)rtFail('expected validated subgroup.');return d;}
function rtMappingData(m){const d=rtMappings.get(m);if(!d)rtFail('expected validated mapping.');return d;}
function rtMonzo(value,primes){
 intervalValueKey(value);
 const out=Array(primes.length).fill(0n);
 for(const t of value.terms){
  if(t.exponent.den!==1n)return null;
  const i=primes.indexOf(t.prime);if(i<0)return null;
  out[i]=rtInt(t.exponent.num);
 }
 return out;
}
export function createTemperamentSubgroup(basis){
 if(!Array.isArray(basis)||!basis.length||basis.length>TEMPERAMENT_LIMITS.dimension)rtFail('subgroup dimension limit or empty basis.');
 const values=Array.from(basis,(v)=>{intervalValueKey(v);if(v.terms.some(t=>t.exponent.den!==1n))rtFail('subgroup basis must be rational JI intervals.');return v;});
 const primes=Array.from(new Set(values.flatMap(v=>v.terms.map(t=>t.prime)))).sort((a,b)=>a<b?-1:a>b?1:0);
 if(primes.length>TEMPERAMENT_LIMITS.ambientPrimes)rtFail('ambient prime dimension limit exceeded.');
 const cols=values.map(v=>rtMonzo(v,primes)),embedding=primes.map((_,i)=>cols.map(c=>c[i]));
 const d=rtDiagonalize(embedding,values.length,{work:0});
 if(d.rank!==values.length)rtFail('subgroup basis is multiplicatively dependent.');
 const s=Object.freeze({basis:Object.freeze(values),primes:Object.freeze(primes),embedding:rtFreezeMatrix(embedding),dimension:values.length});
 rtSubgroups.set(s,d);return s;
}
export function createPrimeTemperamentSubgroup(primes){
 if(!Array.isArray(primes)||!primes.length||primes.length>TEMPERAMENT_LIMITS.dimension)rtFail('prime basis dimension limit.');
 let previous=1n;
 const keys=Array.from(primes,p=>{rtInt(p);if(p<=previous)rtFail('prime basis must be strictly ascending.');previous=p;return p+':1/1';});
 // Reuse bounded exact prime proofs rather than legacy unbounded factoring.
 return createTemperamentSubgroup(parseIntervalValueKeys(keys));
}
export function subgroupCoordinates(s,value){
 const d=rtSubgroupData(s),v=rtMonzo(value,s.primes);
 return v===null?null:rtSolve(d,v,{work:0});
}
function rtCompose(basis,coordinates){
 let out=normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
 for(let i=0;i<basis.length;i++)out=composeIntervalValues(out,powerIntervalValue(basis[i],BigRational.from(coordinates[i])));
 return out;
}
export function intervalFromSubgroupCoordinates(s,coordinates){
 rtSubgroupData(s);return rtCompose(s.basis,rtVector(coordinates,s.dimension));
}
export function createRegularTemperamentMapping(subgroup,matrix){
 rtSubgroupData(subgroup);
 if(!Array.isArray(matrix)||!matrix.length||matrix.length>subgroup.dimension)rtFail('mapping row count outside subgroup dimension.');
 const rows=Array.from(matrix,(row)=>rtVector(row,subgroup.dimension));
 const budget={work:0},d=rtDiagonalize(rows,subgroup.dimension,budget);
 if(d.rank!==rows.length)rtFail('mapping must have full row rank.');
 const imageIndex=rtIndex(d,budget);
 // Nonprimitive map is retained as explicit coordinates in a containing
 // lattice, not mislabeled as a basis of the image or silently defactored.
 const result=Object.freeze({subgroup,matrix:Object.freeze(rows),rank:d.rank,nullity:subgroup.dimension-d.rank,imageIndex,primitive:imageIndex===1n});
 rtMappings.set(result,d);return result;
}
export function mapSubgroupCoordinates(mapping,coordinates){
 rtMappingData(mapping);return Object.freeze(rtMultiply(mapping.matrix,rtVector(coordinates,mapping.subgroup.dimension),{work:0}).map(x=>rtInt(x)));
}
export function mapTemperamentInterval(mapping,source){
 rtMappingData(mapping);const coordinates=subgroupCoordinates(mapping.subgroup,source);
 if(coordinates===null)rtFail('interval outside integer JI subgroup.');
 return Object.freeze({mapping,source,subgroupCoordinates:coordinates,generatorCoordinates:mapSubgroupCoordinates(mapping,coordinates)});
}
export function temperamentKernelBasis(mapping){
 const d=rtMappingData(mapping);
 // D=U M V, so the final n-r columns of unimodular V generate the full
 // integer kernel, not merely independent rational nullspace directions.
 return rtFreezeMatrix(Array.from({length:mapping.nullity},(_,i)=>d.right.map(row=>rtInt(row[i+mapping.rank]))));
}
export function isTemperedComma(mapping,interval){
 return mapTemperamentInterval(mapping,interval).generatorCoordinates.every(x=>x===0n);
}
export function validateTemperamentKernelBasis(mapping,commas){
 const d=rtMappingData(mapping);
 if(!Array.isArray(commas)||commas.length>mapping.nullity)rtFail('comma basis count exceeds nullity.');
 const b={work:0};
 const cols=Array.from(commas,(row)=>{
  const v=rtVector(row,mapping.subgroup.dimension),z=rtMultiply(d.rightInverse,v,b);
  if(z.slice(0,mapping.rank).some(x=>x!==0n))rtFail('comma is not in mapping kernel.');
  return z.slice(mapping.rank);
 });
 const k=rtDiagonalize(Array.from({length:mapping.nullity},(_,i)=>cols.map(c=>c[i])),cols.length,b);
 if(k.rank!==cols.length)rtFail('comma list is linearly dependent.');
 const index=k.rank===mapping.nullity?rtIndex(k,b):null;
 return Object.freeze({complete:index===1n,rank:k.rank,index});
}
export function createTemperamentGeneratorTuning(mapping,generators){
 rtMappingData(mapping);
 if(!Array.isArray(generators)||generators.length!==mapping.rank)rtFail('generator count must equal mapping rank.');
 let terms=0;
 const g=Array.from(generators,(v)=>{intervalValueKey(v);if((terms+=v.terms.length)>4096)rtFail('aggregate generator term limit exceeded.');return v;});
 const t=Object.freeze({mapping,generators:Object.freeze(g)});rtTunings.add(t);return t;
}
export function realizeTemperamentCoordinates(tuning,coordinates){
 if(!rtTunings.has(tuning))rtFail('expected validated generator tuning.');
 return rtCompose(tuning.generators,rtVector(coordinates,tuning.mapping.rank));
}
export function realizeTemperamentInterval(tuning,source){
 if(!rtTunings.has(tuning))rtFail('expected validated generator tuning.');
 const mapped=mapTemperamentInterval(tuning.mapping,source);
 return Object.freeze({...mapped,tuning,interval:realizeTemperamentCoordinates(tuning,mapped.generatorCoordinates)});
}

export function isTuningReference(value){return typeof value==='object'&&value!==null&&trKnown.has(value);}
// Exact scale geometry distinct from source identities and sounded events.

export const EXACT_SCALE_LIMITS=Object.freeze({members:512,terms:4096,comparisons:8192,chainIndex:1000000});
const scKnown=new WeakSet(),scModes=new WeakSet();
const scOne=normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
function scFail(message){throw new InvariantViolationError('Exact scale: '+message);}
function scId(id){if(typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id))scFail('invalid identity.');return id;}
function scCheck(scale){if(!scKnown.has(scale))scFail('expected validated scale.');return scale;}
function scPeriod(period){if(period!==null&&compareIntervalValues(period,scOne)<=0)scFail('period must exceed unison.');return period;}
function scCount(xs){if(!Array.isArray(xs)||!xs.length||xs.length>EXACT_SCALE_LIMITS.members)scFail('member count limit or empty scale.');}
function scRecord(obj,fields,optional=[]){if(!obj||typeof obj!=='object'||Array.isArray(obj)||fields.some(k=>!Object.prototype.hasOwnProperty.call(obj,k))||Object.keys(obj).some(k=>!fields.includes(k)&&!optional.includes(k)))scFail('invalid specification fields.');}
function scReduce(value,period){
 intervalValueKey(value);return period===null?{index:0n,remainder:value}:reduceIntervalValueToPeriod(value,period);
}
function scSort(degrees){
 let comparisons=0;return degrees.sort((a,b)=>{if(++comparisons>EXACT_SCALE_LIMITS.comparisons)scFail('comparison work limit exceeded.');return compareIntervalValues(a.interval,b.interval)||(a.id<b.id?-1:a.id>b.id?1:0);});
}
function scStore(id,period,origin,degrees){
 intervalValueKey(origin);let terms=origin.terms.length+(period?.terms.length??0);
 for(const d of degrees){terms+=d.interval.terms.length;for(const p of d.provenance){terms+=p.source.terms.length;if(p.kind==='generator')terms+=p.generator.terms.length+p.seed.terms.length;if(p.kind==='temperament')terms+=p.realization.interval.terms.length;}if(terms>EXACT_SCALE_LIMITS.terms)scFail('aggregate term limit exceeded.');}
 const result=Object.freeze({id,period,origin,degrees:Object.freeze([...degrees])});scKnown.add(result);return result;
}
function scBuild(id,period,rows){
 scId(id);scPeriod(period);scCount(rows);
 const ids=new Set(),groups=new Map();
 for(const row of rows){
  const p=row.provenance;scId(p.id);if(ids.has(p.id))scFail('duplicate source identity.');ids.add(p.id);
  const key=intervalValueKey(row.interval),g=groups.get(key);
  if(g)g.provenance.push(Object.freeze(p));else groups.set(key,{interval:row.interval,provenance:[Object.freeze(p)]});
 }
 const degrees=Array.from(groups.values(),g=>{
  g.provenance.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  return Object.freeze({id:g.provenance[0].id,interval:g.interval,provenance:Object.freeze(g.provenance)});
 });
 return scStore(id,period,scOne,scSort(degrees));
}
export function createExactScale(spec){
 scRecord(spec,['id','period','members']);scId(spec.id);scPeriod(spec.period);scCount(spec.members);
 return scBuild(spec.id,spec.period,Array.from(spec.members,(m)=>{
  scRecord(m,['id','interval']);scId(m.id);const r=scReduce(m.interval,spec.period);
  return {interval:r.remainder,provenance:{kind:'interval',id:m.id,source:m.interval,periodIndex:r.index}};
 }));
}
export function createScaleFromTuning(id,tuning,memberIds){
 scId(id);if(!isTuningReference(tuning))scFail('expected validated tuning reference.');
 scCount(memberIds);
 return scBuild(id,tuning.period,Array.from(memberIds,memberId=>{
  const m=tuning.members.find(x=>x.id===memberId);if(!m)scFail('unknown tuning member.');
  return {interval:m.interval,provenance:{kind:'tuning',id:m.id,source:m.interval,periodIndex:0n,tuning,memberId:m.id}};
 }));
}
function scChainIndex(i){const max=BigInt(EXACT_SCALE_LIMITS.chainIndex);if(typeof i!=='bigint'||i < -max||i>max)scFail('generator index limit exceeded.');return i;}
export function createGeneratorScale(spec){
 scRecord(spec,['id','period','generator','start','count'],['seed']);scId(spec.id);scPeriod(spec.period);intervalValueKey(spec.generator);
 const seed=spec.seed??scOne;intervalValueKey(seed);scChainIndex(spec.start);
 if(!Number.isSafeInteger(spec.count)||spec.count<1||spec.count>EXACT_SCALE_LIMITS.members)scFail('generator count limit exceeded.');
 scChainIndex(spec.start+BigInt(spec.count-1));
 return scBuild(spec.id,spec.period,Array.from({length:spec.count},(_,i)=>{
  const exponent=spec.start+BigInt(i),source=composeIntervalValues(seed,powerIntervalValue(spec.generator,BigRational.from(exponent))),r=scReduce(source,spec.period);
  return {interval:r.remainder,provenance:{kind:'generator',id:exponent<0n?'g-neg-'+(-exponent):'g-'+exponent,source,periodIndex:r.index,generator:spec.generator,seed,exponent}};
 }));
}
export function createScaleFromTemperament(spec){
 scRecord(spec,['id','period','tuning','members']);scId(spec.id);scPeriod(spec.period);scCount(spec.members);
 return scBuild(spec.id,spec.period,Array.from(spec.members,(m)=>{
  scRecord(m,['id','interval']);scId(m.id);
  const realization=realizeTemperamentInterval(spec.tuning,m.interval),r=scReduce(realization.interval,spec.period);
  return {interval:r.remainder,provenance:{kind:'temperament',id:m.id,source:m.interval,periodIndex:r.index,realization}};
 }));
}
// Transposition moves the base origin, never rewrites degree provenance.
export function transposeExactScale(scale,interval){
 scCheck(scale);return scStore(scale.id,scale.period,composeIntervalValues(scale.origin,interval),scale.degrees);
}
export function exactScaleDegreeValue(scale,degreeId){
 scCheck(scale);const d=scale.degrees.find(x=>x.id===degreeId);if(!d)scFail('unknown scale degree.');
 return composeIntervalValues(scale.origin,d.interval);
}
// Mode is a view over the immutable base. For periodic scales its root
// is unison and earlier degrees wrap by exactly one period. Finite modes
// simply re-root without wrapping, retaining below-root degrees.
export function createExactScaleMode(scale,rootDegreeId){
 scCheck(scale);const root=scale.degrees.findIndex(d=>d.id===rootDegreeId);if(root<0)scFail('unknown scale degree.');
 const base=scale.degrees[root],origin=composeIntervalValues(scale.origin,base.interval);
 const ordered=scale.period===null?scale.degrees:[...scale.degrees.slice(root),...scale.degrees.slice(0,root)];
 let terms=origin.terms.length;
 const degrees=ordered.map((d,i)=>{
  let relative=divideIntervalValues(d.interval,base.interval);
  if(scale.period!==null&&i>=scale.degrees.length-root)relative=composeIntervalValues(relative,scale.period);
  if((terms+=relative.terms.length)>EXACT_SCALE_LIMITS.terms)scFail('mode term limit exceeded.');
  return Object.freeze({...d,interval:relative});
 });
 const result=Object.freeze({scale,rootDegreeId:base.id,origin,degrees:Object.freeze(degrees)});scModes.add(result);return result;
}
export function rotateExactScaleMode(mode,offset){
 if(!scModes.has(mode))scFail('expected validated mode.');
 if(mode.scale.period===null)scFail('finite scale has no cyclic rotation.');
 if(!Number.isSafeInteger(offset)||Math.abs(offset)>EXACT_SCALE_LIMITS.chainIndex)scFail('rotation offset limit exceeded.');
 const n=mode.scale.degrees.length,i=mode.scale.degrees.findIndex(d=>d.id===mode.rootDegreeId),next=((i+offset)%n+n)%n;
 return createExactScaleMode(mode.scale,mode.scale.degrees[next].id);
}
export function transposeExactScaleMode(mode,interval){
 if(!scModes.has(mode))scFail('expected validated mode.');
 return createExactScaleMode(transposeExactScale(mode.scale,interval),mode.rootDegreeId);
}
// Exact cyclic/finite successive steps, no artificial unison. The wrap
// interval is P*first/last (also P for a one-degree periodic scale).
export function exactScaleSteps(input){
 const mode=scModes.has(input),scale=mode?(input).scale:scCheck(input);
 const degrees=input.degrees,steps=[];let terms=0;
 for(let i=0;i<degrees.length;i++){
  const wrap=i===degrees.length-1;if(wrap&&scale.period===null)break;
  const from=degrees[i],to=degrees[(i+1)%degrees.length];
  let interval=divideIntervalValues(to.interval,from.interval);
  if(wrap)interval=composeIntervalValues(interval,scale.period);
  if((terms+=interval.terms.length)>EXACT_SCALE_LIMITS.terms)scFail('step term limit exceeded.');
  steps.push(Object.freeze({fromDegreeId:from.id,toDegreeId:to.id,interval,wrap}));
 }
 return Object.freeze(steps);
}

export function exactScalePeriod(input){return scModes.has(input)?input.scale.period:scCheck(input).period;}

export const SCALE_ANALYSIS_LIMITS=Object.freeze({pairs:65536,terms:262144,comparisons:524288,equivalenceWork:262144});
function saFail(s){throw new InvariantViolationError('Scale analysis: '+s);}
function saGcd(a,b){while(b){const r=a%b;a=b;b=r;}return a;}
function saSame(a,b){return a.length===b.length&&a.every((x,i)=>x===b[i]);}
function saMinimal(keys){for(let k=1;k<=keys.length;k++)if(keys.length%k===0&&keys.every((x,i)=>x===keys[i%k]))return k;return keys.length;}
export function exactGenericIntervalSpectra(s){
 const period=exactScalePeriod(s),n=s.degrees.length,cyclic=period!==null;
 if((cyclic?n*(n-1):n*(n-1)/2)>SCALE_ANALYSIS_LIMITS.pairs)saFail('pair work limit exceeded.');
 let terms=0,comparisons=0;
 const result=[];
 for(let d=1;d<n;d++){
  const groups=new Map();
  for(let i=0;i<(cyclic?n:n-d);i++){
   const j=i+d;
   let interval=divideIntervalValues(s.degrees[j%n].interval,s.degrees[i].interval);
   if(j>=n)interval=composeIntervalValues(interval,period);
   if((terms+=interval.terms.length)>SCALE_ANALYSIS_LIMITS.terms)saFail('interval term work limit exceeded.');
   const key=intervalValueKey(interval),g=groups.get(key);
   if(g)g.starts.push(i);else groups.set(key,{interval,starts:[i]});
  }
  const specific=Array.from(groups.values()).sort((a,b)=>{
   if(++comparisons>SCALE_ANALYSIS_LIMITS.comparisons)saFail('comparison work limit exceeded.');
   return compareIntervalValues(a.interval,b.interval);
  }).map(g=>Object.freeze({interval:g.interval,count:g.starts.length,starts:Object.freeze(g.starts)}));
  result.push(Object.freeze({distance:d,specific:Object.freeze(specific)}));
 }
 return Object.freeze(result);
}
function saWitness(s,spectra,wellFormed){
 const n=s.degrees.length;if(n<2)return null;
 const groups=new Map();
 for(const row of spectra)for(const item of row.specific){
  if(wellFormed&&(saGcd(row.distance,n)!==1||item.count<n-1))continue;
  const key=intervalValueKey(item.interval)+(wellFormed?':'+row.distance:'');
  let g=groups.get(key);if(!g){g={interval:item.interval,edges:[]};groups.set(key,g);}
  for(const i of item.starts)g.edges.push([i,(i+row.distance)%n]);
 }
 for(const g of groups.values()){
  if(g.edges.length<n-1)continue;
  const next=new Map(g.edges),incoming=new Set(g.edges.map(e=>e[1]));
  const start=g.edges.length===n?0:Array.from({length:n},(_,i)=>i).find(i=>!incoming.has(i));
  if(start===undefined)continue;
  const order=[],seen=new Set();let p=start;
  while(p!==undefined&&!seen.has(p)&&order.length<n){seen.add(p);order.push(p);p=next.get(p);}
  if(order.length!==n)continue;
  const d=(order[1]-order[0]+n)%n;
  return Object.freeze({generator:g.interval,startDegreeId:s.degrees[start].id,degreeIds:Object.freeze(order.map(i=>s.degrees[i].id)),genericDistance:order.slice(1).every((j,i)=>(j-order[i]+n)%n===d)?d:null});
 }
 return null;
}
export function analyzeExactScale(s){
 const period=exactScalePeriod(s),periodic=period!==null,n=s.degrees.length,spectra=exactGenericIntervalSpectra(s),steps=exactScaleSteps(s);
 const keys=steps.map(x=>intervalValueKey(x.interval)),adjacent=new Set(keys).size;
 let maximum=0,total=0,constant=true,proper=true,strict=true,previous;
 const seen=new Set();
 for(const row of spectra){
  maximum=Math.max(maximum,row.specific.length);total+=row.specific.length;
  const minimum=row.specific[0].interval;
  if(previous!==undefined){const c=compareIntervalValues(previous,minimum);if(c>0)proper=false;if(c>=0)strict=false;}
  previous=row.specific[row.specific.length-1].interval;
  for(const v of row.specific){const key=intervalValueKey(v.interval);if(seen.has(key))constant=false;seen.add(key);}
 }
 const myhill=periodic?n>=2&&spectra.every(row=>row.specific.length===2):null;
 const mos=periodic?n>=2&&adjacent===2&&maximum===2:null;
 const word=periodic?saMinimal(keys):null;
 const generator=periodic?saWitness(s,spectra,false):null,well=periodic?saWitness(s,spectra,true):null;
 let notation=null;
 if(adjacent===1)notation=keys.length+'L 0s';
 else if(adjacent===2){
  const sizes=Array.from(new Map(steps.map(x=>[intervalValueKey(x.interval),x.interval])).values()).sort(compareIntervalValues);
  const large=intervalValueKey(sizes[1]),count=keys.filter(k=>k===large).length;
  notation=count+'L '+(keys.length-count)+'s';
 }
 const mean=BigRational.from(BigInt(total),BigInt(spectra.length||1));Object.freeze(mean);
 return Object.freeze({cardinality:n,periodic,spectra,adjacentVariety:adjacent,maximumVariety:maximum,meanVariety:mean,isMyhill:myhill,isMos:mos,isStrictMos:myhill,isMultiMos:periodic?mos===true&&word!==null&&word<n:null,isEqualStep:keys.length>0&&adjacent===1,isWellFormed:periodic?n>=2&&well!==null:null,generator,wellFormedGenerator:well,isConstantStructure:constant,isProper:proper,isStrictlyProper:strict,minimalWordLength:word,notation});
}
function saReferenceKeys(s){
 const period=exactScalePeriod(s);
 return s.degrees.map(d=>{const absolute=composeIntervalValues(s.origin,d.interval);return intervalValueKey(period===null?absolute:reduceIntervalValueToPeriod(absolute,period).remainder);}).sort();
}
export function compareExactScaleGeometry(a,b){
 const ap=exactScalePeriod(a),bp=exactScalePeriod(b),samePeriod=ap===null?bp===null:bp!==null&&equalIntervalValues(ap,bp);
 const sameOrderedValues=samePeriod&&saSame(a.degrees.map(d=>intervalValueKey(d.interval)),b.degrees.map(d=>intervalValueKey(d.interval)));
 const x=exactScaleSteps(a).map(d=>intervalValueKey(d.interval)),y=exactScaleSteps(b).map(d=>intervalValueKey(d.interval)),offsets=[];
 const sameCount=a.degrees.length===b.degrees.length;
 if(samePeriod&&sameCount){
  if(ap===null){if(saSame(x,y))offsets.push(0);}
  else{if(x.length*x.length>SCALE_ANALYSIS_LIMITS.equivalenceWork)saFail('equivalence work limit exceeded.');
   for(let k=0;k<x.length;k++)if(x.every((v,i)=>v===y[(i+k)%y.length]))offsets.push(k);}
 }
 const root=(s)=>'rootDegreeId' in s?s.degrees.findIndex(d=>d.id===s.rootDegreeId):0;
 return Object.freeze({samePeriod,sameOrderedValues,sameRootedShape:samePeriod&&sameCount&&saSame(x,y)&&root(a)===root(b),sameReferenceCollection:samePeriod&&sameCount&&saSame(saReferenceKeys(a),saReferenceKeys(b)),transpositionEquivalent:offsets.length>0,rotationOffsets:Object.freeze(ap===null?[]:offsets)});
}

// src/scales/pattern/mos.ts
// Abstract balanced cyclic words; nominal identities survive acoustic degeneracy.

export const MOS_LIMITS=Object.freeze({degrees:256,rotation:1000000,weightBits:128});
const mosKnown=new WeakSet();
const mosOne=normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
function mosFail(message){throw new InvariantViolationError('MOS: '+message);}
function mosGcd(a,b){while(b){const r=a%b;a=b;b=r;}return a;}
function mosCheck(p){if(!mosKnown.has(p))mosFail('expected validated pattern.');return p;}
function mosCounts(a,b){
 if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<1||b<1||a+b>MOS_LIMITS.degrees)mosFail('positive integer counts and degree limit required.');
}
function mosStore(degrees,a,b){
 const repetitions=mosGcd(a,b),p=Object.freeze({largeCount:a,smallCount:b,repetitions,primitiveLength:(a+b)/repetitions,degrees:Object.freeze([...degrees]),notation:a+'L '+b+'s'});
 mosKnown.add(p);return p;
}
// Upper mechanical word: ceil((i+1)a/n)-ceil(ia/n).
export function createMosPattern(largeCount,smallCount){
 mosCounts(largeCount,smallCount);const n=largeCount+smallCount;
 return mosStore(Array.from({length:n},(_,i)=>Object.freeze({id:'d-'+i,outgoing:(Math.ceil((i+1)*largeCount/n)>Math.ceil(i*largeCount/n)?'L':'s')})),largeCount,smallCount);
}
// Explicit word validation: every cyclic window length differs by at most one
// in number of Ls. Do not accept an arbitrary two-size pattern as MOS.
export function parseMosPattern(word){
 if(typeof word!=='string'||word.length>MOS_LIMITS.degrees||!/^[Ls]+$/.test(word))mosFail('expected compact L/s word.');
 const a=Array.from(word).filter(x=>x==='L').length,n=word.length;mosCounts(a,n-a);
 for(let d=1;d<n;d++){
  let count=0;for(let i=0;i<d;i++)if(word[i]==='L')count++;
  let lo=count,hi=count;
  for(let i=1;i<n;i++){count+=Number(word[(i+d-1)%n]==='L')-Number(word[i-1]==='L');lo=Math.min(lo,count);hi=Math.max(hi,count);if(hi-lo>1)mosFail('word is not cyclically balanced.');}
 }
 return mosStore(Array.from(word,(outgoing,i)=>Object.freeze({id:'d-'+i,outgoing:outgoing})),a,n-a);
}
export function rotateMosPattern(pattern,offset){
 const p=mosCheck(pattern),n=p.degrees.length;
 if(!Number.isSafeInteger(offset)||Math.abs(offset)>MOS_LIMITS.rotation)mosFail('rotation limit exceeded.');
 const k=((offset%n)+n)%n;
 return mosStore([...p.degrees.slice(k),...p.degrees.slice(0,k)],p.largeCount,p.smallCount);
}
// Recover both complementary generators in the primitive period from
// symbolic windows, independent of tuning. For each coprime generic span,
// the common composition must occur m-1 times (one exceptional window).
export function recoverMosGenerators(pattern){
 const p=mosCheck(pattern),m=p.primitiveLength,word=p.degrees.slice(0,m),result=[];
 for(let d=1;d<m;d++){
  if(mosGcd(d,m)!==1)continue;
  const counts=word.map((_,i)=>{let a=0;for(let j=0;j<d;j++)if(word[(i+j)%m].outgoing==='L')a++;return a;});
  for(const a of new Set(counts)){
   if(counts.filter(x=>x===a).length!==m-1)continue;
   const exceptional=counts.findIndex(x=>x!==a),start=(exceptional+d)%m;
   const indices=Array.from({length:m},(_,i)=>(start+i*d)%m);
   if(indices.slice(0,-1).some(i=>counts[i]!==a))mosFail('invalid generator witness.');
   result.push(Object.freeze({genericDistance:d,largeSteps:a,smallSteps:d-a,startDegreeId:word[start].id,degreeIds:Object.freeze(indices.map(i=>word[i].id))}));
  }
 }
 return Object.freeze(result);
}
function mosPow(v,n){return powerIntervalValue(v,BigRational.from(BigInt(n)));}
// Given independently exact L and s intervals, derive total span.
// L>=s>=unison; reverse-labelled (backwards) MOS not accepted.
export function realizeMosSteps(pattern,id,large,small){
 const p=mosCheck(pattern);
 if(compareIntervalValues(small,mosOne)<0||compareIntervalValues(large,small)<0||compareIntervalValues(large,mosOne)<=0)mosFail('require L >= s >= unison and L > unison.');
 const period=composeIntervalValues(mosPow(large,p.largeCount),mosPow(small,p.smallCount));
 const primitivePeriod=powerIntervalValue(period,BigRational.from(1n,BigInt(p.repetitions)));
 let position=mosOne;
 const members=p.degrees.map(d=>{const value=position;position=composeIntervalValues(position,d.outgoing==='L'?large:small);return {id:d.id,interval:value};});
 if(!equalIntervalValues(position,period))mosFail('period closure failure.');
 const scale=createExactScale({id,period,members});
 const bySource=new Map();
 for(const d of scale.degrees)for(const q of d.provenance)bySource.set(q.id,{id:d.id,periodIndex:q.periodIndex});
 const nominalDegrees=members.map(d=>{const target=bySource.get(d.id);if(!target)mosFail('missing nominal identity.');return Object.freeze({...d,acousticDegreeId:target.id,periodIndex:target.periodIndex});});
 const generators=recoverMosGenerators(p).map(nominal=>Object.freeze({nominal,interval:composeIntervalValues(mosPow(large,nominal.largeSteps),mosPow(small,nominal.smallSteps))}));
 const form=equalIntervalValues(small,mosOne)?'collapsed':equalIntervalValues(large,small)?'equalized':'distinct';
 return Object.freeze({pattern:p,period,primitivePeriod,large,small,form,nominalDegrees:Object.freeze(nominalDegrees),scale,generators:Object.freeze(generators)});
}
// Exact log-size weights. 1:1 equalized, 1:0 collapsed. Rational hardness
// h is L/s in logarithmic units, NOT the quotient of frequency ratios.
export function realizeMosWeights(pattern,id,period,largeWeight,smallWeight){
 const p=mosCheck(pattern);
 for(const w of [largeWeight,smallWeight])if(!(w instanceof BigRational)||typeof w.num!=='bigint'||typeof w.den!=='bigint'||w.den<=0n||(w.num<0n?-w.num:w.num).toString(2).length>MOS_LIMITS.weightBits||w.den.toString(2).length>MOS_LIMITS.weightBits)mosFail('invalid or oversized rational weight.');
 if(smallWeight.num<0n||largeWeight.num<=0n||largeWeight.cmp(smallWeight)<0)mosFail('require large weight >= small weight >= 0 and positive large weight.');
 if(compareIntervalValues(period,mosOne)<=0)mosFail('period must exceed unison.');
 const total=largeWeight.mul(BigRational.from(BigInt(p.largeCount))).add(smallWeight.mul(BigRational.from(BigInt(p.smallCount))));
 const r=realizeMosSteps(p,id,powerIntervalValue(period,largeWeight.div(total)),powerIntervalValue(period,smallWeight.div(total)));
 if(!equalIntervalValues(r.period,period))mosFail('requested period closure failure.');
 return r;
}
export function realizeMosHardness(pattern,id,period,hardness){
 return realizeMosWeights(pattern,id,period,hardness,BigRational.from(1n));
}

// src/tuning/collection.ts
// Concurrent immutable pitch references. No viewport, snap or musical event state.

export const PITCH_REFERENCE_COLLECTION_LIMITS=Object.freeze({references:32,members:4096,terms:16384,index:1000000,positions:4096});
export const PITCH_REFERENCE_COLLECTION_FORMAT='xen-pitch-reference-collection-v1';
const pcReferences=new WeakSet(),pcCollections=new WeakSet();
const pcOne=normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
function pcFail(message){throw new InvariantViolationError('Pitch reference collection: '+message);}
function pcId(id){if(typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id))pcFail('invalid identity.');return id;}
function pcRecord(o,keys){if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(o,k)))pcFail('invalid qualified identity fields.');}
function pcIndex(i){const max=BigInt(PITCH_REFERENCE_COLLECTION_LIMITS.index);if(typeof i!=='bigint'||i < -max||i>max)pcFail('period index limit exceeded.');return i;}
function pcRoot(hz){if(!Number.isFinite(hz)||hz<=0)pcFail('reference frequency must be finite and positive.');return hz;}
function pcCheckRef(r){if(!pcReferences.has(r))pcFail('expected validated pitch reference.');return r;}
function pcCheckCollection(c){if(!pcCollections.has(c))pcFail('expected validated pitch reference collection.');return c;}
function pcStore(r){
 pcId(r.id);pcRoot(r.rootHz);intervalValueKey(r.origin);
 const result=Object.freeze({...r,source:Object.freeze(r.source),members:Object.freeze(r.members.map(m=>Object.freeze(m)))});
 pcReferences.add(result);return result;
}
export function createTuningPitchReference(id,tuning,origin=pcOne){
 if(!isTuningReference(tuning))pcFail('expected validated tuning reference.');
 return pcStore({id,rootHz:tuning.rootHz,origin,period:tuning.period,members:tuning.members,source:{kind:'tuning',tuning}});
}
// A scale or modal view retains its exact origin; the caller supplies the
// numerical frequency anchor. Each source occurrence remains selectable,
// even where several nominal members share an acoustic degree.
export function createScalePitchReference(id,scale,rootHz){
 const period=exactScalePeriod(scale);
 const members=scale.degrees.flatMap(d=>d.provenance.map(p=>({id:p.id,interval:d.interval,acousticDegreeId:d.id,provenance:p})));
 return pcStore({id,rootHz,origin:scale.origin,period,members,source:{kind:'scale',scale}});
}
export function createPitchReferenceCollection(references=[]){
 if(!Array.isArray(references)||references.length>PITCH_REFERENCE_COLLECTION_LIMITS.references)pcFail('reference count limit exceeded.');
 const ids=new Set();let members=0,terms=0;
 const refs=Array.from(references,(r)=>{
  pcCheckRef(r);if(ids.has(r.id))pcFail('duplicate reference identity.');ids.add(r.id);
  members+=r.members.length;terms+=r.origin.terms.length+(r.period?.terms.length??0);
  for(const m of r.members)terms+=m.interval.terms.length;
  if(members>PITCH_REFERENCE_COLLECTION_LIMITS.members||terms>PITCH_REFERENCE_COLLECTION_LIMITS.terms)pcFail('aggregate inventory limit exceeded.');
  return r;
 });
 const c=Object.freeze({format:PITCH_REFERENCE_COLLECTION_FORMAT,references:Object.freeze(refs)});pcCollections.add(c);return c;
}
export function isPitchReferenceCollection(value){return typeof value==='object'&&value!==null&&pcCollections.has(value);}
export function withPitchReference(c,r){
 pcCheckCollection(c);pcCheckRef(r);const old=c.references.find(x=>x.id===r.id);
 if(old===r)return c;
 return createPitchReferenceCollection(old?c.references.map(x=>x.id===r.id?r:x):[...c.references,r]);
}
export function removePitchReference(c,id){
 pcCheckCollection(c);pcId(id);if(!c.references.some(r=>r.id===id))pcFail('unknown reference identity.');
 return createPitchReferenceCollection(c.references.filter(r=>r.id!==id));
}
export function qualifiedPitchMemberKey(member){
 pcRecord(member,['referenceId','memberId']);return pcId(member.referenceId)+':'+pcId(member.memberId);
}
export function qualifiedPitchPositionKey(position){
 pcRecord(position,['referenceId','memberId','periodIndex']);return qualifiedPitchMemberKey({referenceId:position.referenceId,memberId:position.memberId})+':'+pcIndex(position.periodIndex);
}
function pcFind(c,position){
 const reference=c.references.find(r=>r.id===position.referenceId);if(!reference)pcFail('unknown reference identity.');
 const member=reference.members.find(m=>m.id===position.memberId);if(!member)pcFail('unknown member identity.');
 return Object.freeze({referenceId:reference.id,memberId:member.id,reference,member});
}
// Independent consumers can use different selections; no visibility or snap
// preference is stored here. Explicit lists validated, returned in collection order.
export function selectPitchReferenceMembers(c,selection='all'){
 pcCheckCollection(c);if(selection==='none')return Object.freeze([]);
 const keys=new Set();
 if(selection!=='all'){
  if(!Array.isArray(selection)||selection.length>PITCH_REFERENCE_COLLECTION_LIMITS.members)pcFail('invalid selection or selection limit exceeded.');
  for(const s of selection){const key=qualifiedPitchMemberKey(s);if(keys.has(key))pcFail('duplicate selected member.');pcFind(c,s);keys.add(key);}
 }
 const out=[];
 for(const reference of c.references)for(const member of reference.members){
  if(selection!=='all'&&!keys.has(reference.id+':'+member.id))continue;
  out.push(Object.freeze({referenceId:reference.id,memberId:member.id,reference,member}));
 }
 return Object.freeze(out);
}
export function resolvePitchReferencePosition(c,position){
 pcCheckCollection(c);qualifiedPitchPositionKey(position);const found=pcFind(c,position),r=found.reference,k=position.periodIndex;
 if(r.period===null&&k!==0n)pcFail('finite reference has no repetition.');
 const relative=k===0n?found.member.interval:composeIntervalValues(found.member.interval,powerIntervalValue(r.period,BigRational.from(k)));
 return Object.freeze({...found,periodIndex:k,rootHz:r.rootHz,interval:composeIntervalValues(r.origin,relative)});
}
// Equality of root-relative exact values under the same numerical anchor.
// Different numerical anchors are explicitly indeterminate at this layer.
export function comparePitchReferenceValue(c,a,b){
 const x=resolvePitchReferencePosition(c,a),y=resolvePitchReferencePosition(c,b);
 return x.rootHz===y.rootHz?equalIntervalValues(x.interval,y.interval):null;
}
// Batch resolution is bounded and atomic. No numerical evaluation or
// accidental loss of qualified identities at coincident pitches.
export function resolvePitchReferencePositions(c,positions){
 pcCheckCollection(c);
 if(!Array.isArray(positions)||positions.length>PITCH_REFERENCE_COLLECTION_LIMITS.positions)pcFail('position count limit exceeded.');
 const keys=new Set();let terms=0;
 return Object.freeze(Array.from(positions,(p)=>{
  const key=qualifiedPitchPositionKey(p);if(keys.has(key))pcFail('duplicate qualified position.');keys.add(key);
  const out=resolvePitchReferencePosition(c,p);if((terms+=out.interval.terms.length)>PITCH_REFERENCE_COLLECTION_LIMITS.terms)pcFail('aggregate position term limit exceeded.');
  return out;
 }));
}

// src/tuning/projection.ts
// Bounded independent pitch sequences. Exact identity is never inferred from floats.

export const PITCH_PROJECTION_LIMITS=Object.freeze({guides:4096,members:16384,evaluations:131072,terms:524288,comparisons:524288,corrections:8});
const ppMaxIndex=PITCH_REFERENCE_COLLECTION_LIMITS.index;
function ppFail(message){throw new InvariantViolationError('Pitch projection: '+message);}
function ppFinite(x){if(!Number.isFinite(x))ppFail('pitch must be finite.');return x;}
function ppLimit(x,max){if(!Number.isSafeInteger(x)||x<1||x>max)ppFail('invalid query limit.');return x;}
function ppOptions(o,snap){
 if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!['selection','maxGuides','maxMembers',...(snap?['direction','tie','minPitch','maxPitch']:[])].includes(k)))ppFail('invalid query options.');
 return {selection:o.selection??'all',maxGuides:ppLimit(o.maxGuides??PITCH_PROJECTION_LIMITS.guides,PITCH_PROJECTION_LIMITS.guides),maxMembers:ppLimit(o.maxMembers??PITCH_PROJECTION_LIMITS.members,PITCH_PROJECTION_LIMITS.members)};
}
function ppBudget(){return {evaluations:0,terms:0,comparisons:0};}
function ppCharge(b,v){if(++b.evaluations>PITCH_PROJECTION_LIMITS.evaluations||(b.terms+=v.terms.length)>PITCH_PROJECTION_LIMITS.terms)ppFail('evaluation work limit exceeded.');}
function ppCompare(b){if(++b.comparisons>PITCH_PROJECTION_LIMITS.comparisons)ppFail('comparison work limit exceeded.');}
function ppSeries(c,selection,b){
 const periods=new Map();
 return selectPitchReferenceMembers(c,selection).map(selected=>{
  const r=selected.reference,base=composeIntervalValues(r.origin,selected.member.interval),rootPitch=hzToPitch(r.rootHz);
  ppCharge(b,base);const basePitch=ppFinite(rootPitch+evaluateIntervalValueCents(base));
  let periodCents=periods.get(r);
  if(periodCents===undefined){
   periodCents=r.period===null?null:evaluateIntervalValueCents(r.period);
   if(periodCents!==null&&!(periodCents>0))ppFail('period loses numerical precision.');
   periods.set(r,periodCents);
  }
  return {selected,base,basePitch,rootPitch,periodCents,cache:new Map()};
 });
}
function ppAt(s,k,b){
 const old=s.cache.get(k);if(old)return old;
 const r=s.selected.reference;
 if(!Number.isSafeInteger(k)||Math.abs(k)>ppMaxIndex||r.period===null&&k!==0)ppFail('period index limit exceeded.');
 const interval=k===0?s.base:composeIntervalValues(s.base,powerIntervalValue(r.period,BigRational.from(BigInt(k))));
 ppCharge(b,interval);
 const relative=evaluateIntervalValueCents(interval),pitch=ppFinite(s.rootPitch+relative);
 if(interval.terms.length&&pitch===s.rootPitch)ppFail('distinct interval collapses at reference precision.');
 const point={pitch,position:Object.freeze({...s.selected,rootHz:r.rootHz,periodIndex:BigInt(k),interval})};
 s.cache.set(k,point);return point;
}
function ppPair(a,z){
 if(!(a.pitch<z.pitch))ppFail('distinct periodic pitches collapse or reverse at numerical precision.');
}
// Affine log seed is only a locator. Correct against canonical symbolic
// evaluations, including adjacent candidates outside a closed query range.
function ppBracket(s,target,b){
 if(s.periodCents===null)ppFail('cannot bracket finite member.');
 let k=Math.max(-ppMaxIndex,Math.min(ppMaxIndex,Math.floor((target-s.basePitch)/s.periodCents)));
 for(let attempt=0;attempt<=PITCH_PROJECTION_LIMITS.corrections;attempt++){
  const cur=ppAt(s,k,b);
  if(cur.pitch>=target){
   if(k===-ppMaxIndex){ppPair(cur,ppAt(s,k+1,b));return k;}
   const prev=ppAt(s,k-1,b);ppPair(prev,cur);
   if(prev.pitch<target){if(k<ppMaxIndex)ppPair(cur,ppAt(s,k+1,b));return k;}
   k--;
  }else{
   if(k===ppMaxIndex){ppPair(ppAt(s,k-1,b),cur);return k+1;}
   const next=ppAt(s,k+1,b);ppPair(cur,next);
   if(next.pitch>=target){if(k+1<ppMaxIndex)ppPair(next,ppAt(s,k+2,b));return k+1;}
   k++;
  }
 }
 ppFail('period bracket correction exceeds numerical precision limit.');
}
function ppGroups(points,maxGuides,b){
 // Stable sort: collection/inventory declaration order retained at ties.
 points.sort((a,z)=>{ppCompare(b);return a.pitch-z.pitch;});
 const groups=[];
 const previousByRoot=new Map();
 let i=0;
 while(i<points.length){
  const first=points[i],pitch=first.pitch,hz=pitchToHz(pitch);
  const previous=groups[groups.length-1];
  if(previous&&!(hz>previous.hz))ppFail('distinct guide frequencies collapse or reverse at numerical precision.');
  const members=[],exact=new Map();
  while(i<points.length&&points[i].pitch===pitch){
   const point=points[i++],p=point.position,last=previousByRoot.get(p.rootHz);
   if(last){
    ppCompare(b);const cmp=compareIntervalValues(last.position.interval,p.interval);
    if(last.pitch===pitch?cmp!==0:cmp>=0)ppFail('distinct exact pitches collapse or reverse at numerical precision.');
   }
   previousByRoot.set(p.rootHz,point);
   const key=p.rootHz+':'+intervalValueKey(p.interval);let group=exact.get(key);
   if(!group){group={rootHz:p.rootHz,interval:p.interval,members:[]};exact.set(key,group);}
   group.members.push(p);members.push(p);
  }
  if(groups.length>=maxGuides)ppFail('guide count limit exceeded.');
  const nearCollision=!!previous&&pitch-previous.pitch<=8*Number.EPSILON*Math.max(1,Math.abs(pitch),Math.abs(previous.pitch));
  if(nearCollision)previous.nearCollision=true;
  groups.push({pitch,hz,members,exactGroups:Array.from(exact.values(),g=>Object.freeze({...g,members:Object.freeze(g.members)})),coincidence:members.length===1?'single':exact.size===1?'exact':'numeric',nearCollision});
 }
 return Object.freeze(groups.map(g=>Object.freeze({...g,members:Object.freeze(g.members),exactGroups:Object.freeze(g.exactGroups)})));
}
// Inclusive numerical cents bounds. The supported signed index domain is
// explicitly finite; positions beyond it are not eligible. Density failure
// is atomic, and is not an instruction to reduce snapping targets.
export function projectPitchReferenceGuides(c,minPitch,maxPitch,options={}){
 ppFinite(minPitch);ppFinite(maxPitch);if(minPitch>maxPitch)ppFail('invalid pitch range.');
 const o=ppOptions(options,false),b=ppBudget(),series=ppSeries(c,o.selection,b);
 const spans=[];let count=0;
 for(const s of series){
  let lo=0,hi=0;
  if(s.periodCents===null){const p=ppAt(s,0,b).pitch;if(p<minPitch||p>maxPitch)continue;}
  else{
   lo=ppBracket(s,minPitch,b);if(lo>ppMaxIndex)continue;
   const end=ppBracket(s,maxPitch,b);
   hi=end>ppMaxIndex?ppMaxIndex:ppAt(s,end,b).pitch===maxPitch?end:end-1;
   if(hi<lo)continue;
  }
  if((count+=hi-lo+1)>o.maxMembers)ppFail('qualified member count limit exceeded.');
  spans.push({s,lo,hi});
 }
 const points=[];
 for(const {s,lo,hi} of spans){
  let previous;
  for(let k=lo;k<=hi;k++){
   const p=ppAt(s,k,b);if(previous)ppPair(previous,p);
   if(p.pitch<minPitch||p.pitch>maxPitch)ppFail('range projection loses numerical precision.');
   points.push(p);previous=p;
  }
 }
 return ppGroups(points,o.maxGuides,b);
}
// At most two candidates per selected member, independent of viewport density.
// Direction refers to the original requested pitch, not the clamped target.
export function snapPitchReference(c,pitch,options={}){
 ppFinite(pitch);const o=ppOptions(options,true),direction=options.direction??'nearest',tie=options.tie??'higher';
 if(!['nearest','lower','higher'].includes(direction)||!['higher','lower'].includes(tie))ppFail('invalid snap direction or tie policy.');
 const min=options.minPitch===undefined?-Infinity:ppFinite(options.minPitch),max=options.maxPitch===undefined?Infinity:ppFinite(options.maxPitch);
 if(min>max)ppFail('invalid snap range.');
 const b=ppBudget(),series=ppSeries(c,o.selection,b);
 if(direction==='lower'&&pitch<min||direction==='higher'&&pitch>max)return null;
 const target=Math.max(min,Math.min(max,pitch)),points=[];
 for(const s of series){
  const k=s.periodCents===null?0:ppBracket(s,target,b);
  const indices=s.periodCents===null?[0]:[k-1,k].filter(i=>i>=-ppMaxIndex&&i<=ppMaxIndex);
  for(const index of indices){
   const p=ppAt(s,index,b);
   if(p.pitch<min||p.pitch>max||direction==='lower'&&p.pitch>pitch||direction==='higher'&&p.pitch<pitch)continue;
   if(points.length>=o.maxMembers)ppFail('qualified member count limit exceeded.');
   points.push(p);
  }
 }
 // Candidate groups may outnumber visible guides. maxGuides bounds the
 // candidate groups, not the single returned winner.
 const groups=ppGroups(points,o.maxGuides,b);
 let low,high;
 for(const g of groups){if(g.pitch<=pitch)low=g;if(high===undefined&&g.pitch>=pitch)high=g;}
 if(direction==='lower')return low??null;
 if(direction==='higher')return high??null;
 if(!low)return high??null;if(!high)return low;
 const dl=pitch-low.pitch,dh=high.pitch-pitch;
 return dl<dh||dl===dh&&tie==='lower'?low:high;
}


// Stable root identities are independent of reference inventories.
 
const piContexts=new WeakSet(),piIdentities=new WeakSet();
export const PITCH_IDENTITY_LIMITS=Object.freeze({roots:64,offsets:4096});
function piFail(message){throw new InvariantViolationError('Pitch identity: '+message);}
function piId(id){if(typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id))piFail('invalid ID.');return id;}
function piHz(hz){if(!Number.isFinite(hz)||hz<=0)piFail('invalid root frequency.');return hz;}
export function createPitchIdentityContext(roots,collection,bindings){
 if(!isPitchReferenceCollection(collection)||!Array.isArray(roots)||roots.length>PITCH_IDENTITY_LIMITS.roots||!Array.isArray(bindings)||bindings.length!==collection.references.length)piFail('invalid context or limits.');
 const ids=new Map();
 const rs=Array.from(roots,(r)=>{piId(r.id);piHz(r.hz);if(ids.has(r.id))piFail('duplicate root ID.');ids.set(r.id,r.hz);return Object.freeze({id:r.id,hz:r.hz});});
 const seen=new Set();
 const bs=Array.from(bindings,(b)=>{const ref=collection.references.find(r=>r.id===b.referenceId);if(!ref||seen.has(b.referenceId)||ids.get(b.rootId)!==ref.rootHz)piFail('invalid reference root binding.');seen.add(b.referenceId);return Object.freeze({referenceId:b.referenceId,rootId:b.rootId});});
 const c=Object.freeze({roots:Object.freeze(rs),collection,bindings:Object.freeze(bs)});piContexts.add(c);return c;
}
function piStore(a){const v=Object.freeze(a);piIdentities.add(v);return v;}
export function absolutePitchIdentity(pitch){if(!Number.isFinite(pitch))piFail('invalid absolute pitch.');piHz(pitchToHz(pitch));return piStore({kind:'absolute',pitch});}
export function intervalPitchIdentity(rootId,interval){piId(rootId);intervalValueKey(interval);return piStore({kind:'interval',rootId,interval});}
export function degreePitchIdentity(position){qualifiedPitchPositionKey(position);return piStore({kind:'degree',position:Object.freeze({...position})});}
function piExact(c,a){
 if(!piContexts.has(c)||!piIdentities.has(a))piFail('expected validated context and identity.');
 if(a.kind==='absolute')return null;
 const position=a.kind==='degree'?resolvePitchReferencePosition(c.collection,a.position):null;
 const rootId=a.kind==='interval'?a.rootId:c.bindings.find(b=>b.referenceId===a.position.referenceId)?.rootId;
 const root=c.roots.find(r=>r.id===rootId);if(!root)piFail('unresolved root.');
 return {root,interval:a.kind==='interval'?a.interval:position.interval};
}
export function resolveMusicalPitch(c,a){
 const exact=piExact(c,a);
 if(a.kind==='absolute')return Object.freeze({identity:a,pitch:a.pitch,hz:piHz(pitchToHz(a.pitch)),rootId:null,interval:null});
 const {root,interval}=exact;
 const relative=evaluateIntervalValueCents(interval),base=hzToPitch(root.hz),pitch=base+relative;
 if(!Number.isFinite(pitch)||interval.terms.length&&(pitch===base||Math.abs((pitch-base)-relative)>Math.max(1e-12,Math.abs(relative)*1e-9)))piFail('pitch loses numerical precision.');
 const hz=piHz(pitchToHz(pitch));
 if(Math.abs(hzToPitch(hz)-pitch)>1e-8)piFail('frequency round trip loses numerical precision.');
 return Object.freeze({identity:a,pitch,hz,rootId:root.id,interval});
}
export function compareMusicalPitchExact(c,a,b){
 const x=piExact(c,a),y=piExact(c,b);
 return x!==null&&y!==null&&x.root.id===y.root.id?equalIntervalValues(x.interval,y.interval):null;
}
