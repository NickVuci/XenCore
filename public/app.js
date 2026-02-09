/* eslint-env browser */

let api = null;

const statusEl = document.getElementById('loadStatus');
const guardedButtons = Array.from(document.querySelectorAll('[data-requires-lib]'));

function stringifyValue(value) {
  if (typeof value === 'bigint') {
    return `${value.toString()}n`;
  }

  if (value && typeof value === 'object') {
    if ('num' in value && 'den' in value && typeof value.num === 'bigint') {
      return `${value.num.toString()}/${value.den.toString()}`;
    }

    if (Array.isArray(value)) {
      return value.map((item) => stringifyValue(item));
    }

    const result = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      result[key] = stringifyValue(nestedValue);
    }
    return result;
  }

  return value;
}

function print(outEl, payload) {
  outEl.textContent = JSON.stringify(stringifyValue(payload), null, 2);
}

function parseRequiredBigInt(raw, label) {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new Error(`${label} is required.`);
  }
  return BigInt(trimmed);
}

function parseOptionalBigInt(raw) {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  return BigInt(trimmed);
}

function parseRequiredInteger(raw, label, minValue) {
  const trimmed = raw.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    throw new Error(`${label} must be an integer.`);
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed)) {
    throw new Error(`${label} must be a safe integer.`);
  }
  if (parsed < minValue) {
    throw new Error(`${label} must be >= ${minValue}.`);
  }

  return parsed;
}

function parseRequiredDecimalString(raw, label) {
  const trimmed = raw.trim();
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(trimmed)) {
    throw new Error(`${label} must be a plain decimal string.`);
  }
  return trimmed;
}

function parsePrimeList(raw) {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return [];
  }

  if (trimmed.includes(',')) {
    throw new Error('Use period-separated subgroup notation, e.g. 2.3.5');
  }

  return trimmed
    .split('.')
    .map((piece) => piece.trim())
    .filter((piece) => piece.length > 0)
    .map((piece) => BigInt(piece));
}

function parseFractionStrict(raw) {
  return api.parseFraction(raw);
}

function parseFractionList(raw, label) {
  const pieces = raw
    .split(',')
    .map((piece) => piece.trim())
    .filter((piece) => piece.length > 0);

  if (pieces.length < 1) {
    throw new Error(`${label} must contain at least one fraction.`);
  }

  return pieces.map((piece) => parseFractionStrict(piece));
}

function describeMonzo(monzo) {
  return {
    basisPrimes: monzo.basis.primes.map((p) => p.toString()),
    exponents: monzo.exponents.map((e) => e.toString()),
    hash: api.hashMonzo(monzo),
  };
}

function loadLibrary() {
  return import('./xen-tune-core.browser.js');
}

function setReady(ready) {
  for (const btn of guardedButtons) {
    btn.disabled = !ready;
  }
}

function describeScale(scale) {
  const period = scale.periodClass.period;
  const representative = scale.periodClass.representative;
  const members = scale.members.map((member) => {
    const key = api.intervalExprStructuralKey(member);
    let exactRatio = null;
    try {
      exactRatio = api.evaluateIntervalExprExactly(member).toFractionString();
    } catch (error) {
      exactRatio = `non-exact: ${error instanceof Error ? error.message : String(error)}`;
    }
    return {
      key,
      exactRatio,
    };
  });

  return {
    periodClass: {
      periodKey: api.intervalExprStructuralKey(period),
      representativeKey: api.intervalExprStructuralKey(representative),
      shift: scale.periodClass.shift.toString(),
    },
    memberCount: members.length,
    members,
  };
}

async function bootstrap() {
  setReady(false);
  try {
    api = await loadLibrary();
    statusEl.textContent = 'Library loaded from ./xen-tune-core.browser.js';
    statusEl.classList.remove('error');
    setReady(true);
  } catch (error) {
    statusEl.classList.add('error');
    statusEl.textContent =
      'Could not load ./xen-tune-core.browser.js. Run "npm run build:web", then serve the repo root (example: "python -m http.server 8000").';
  }
}

function wireInspector() {
  const typeEl = document.getElementById('inspectorType');
  const inputEl = document.getElementById('inspectorInput');
  const outEl = document.getElementById('inspectOut');
  const buttonEl = document.getElementById('inspectBtn');

  buttonEl.addEventListener('click', () => {
    try {
      const notationType = typeEl.value;
      const raw = inputEl.value;

      if (notationType === 'fraction') {
        const ratio = parseFractionStrict(raw);
        const classification = api.classifyJiInterval(ratio);
        const monzoInfo = describeMonzo(api.toMonzoAutoBasis(ratio).monzo);
        print(outEl, {
          mode: 'exact fraction',
          canonicalRatio: ratio.toFractionString(),
          classification,
          monzo: monzoInfo,
        });
        return;
      }

      if (notationType === 'decimal') {
        const approx = api.parseDecimalRatio(raw);
        print(outEl, {
          mode: 'approx container',
          parsed: approx,
        });
        return;
      }

      const cents = api.parseCents(raw);
      print(outEl, {
        mode: 'approx container',
        parsed: cents,
      });
    } catch (error) {
      outEl.textContent = `Error: ${error instanceof Error ? error.message : String(error)}`;
    }
  });
}

function wireSubgroupCheck() {
  const ratioEl = document.getElementById('subgroupRatio');
  const primesEl = document.getElementById('subgroupPrimes');
  const outEl = document.getElementById('subgroupOut');
  const buttonEl = document.getElementById('subgroupBtn');

  buttonEl.addEventListener('click', () => {
    try {
      const ratio = parseFractionStrict(ratioEl.value);
      const primes = parsePrimeList(primesEl.value);
      const basis = api.createPrimeBasis(primes);
      const result = api.classifyJiIntervalInSubgroup(ratio, basis);

      print(outEl, {
        ratio: ratio.toFractionString(),
        subgroup: basis.primes.map((p) => p.toString()),
        result,
      });
    } catch (error) {
      outEl.textContent = `Error: ${error instanceof Error ? error.message : String(error)}`;
    }
  });
}

function wireGenerator() {
  const searchNumEl = document.getElementById('genSearchNum');
  const searchDenEl = document.getElementById('genSearchDen');
  const maxOddEl = document.getElementById('genMaxOdd');
  const maxPrimeEl = document.getElementById('genMaxPrime');
  const subgroupEl = document.getElementById('genSubgroup');
  const orderEl = document.getElementById('genOrder');
  const outEl = document.getElementById('generateOut');
  const buttonEl = document.getElementById('generateBtn');

  buttonEl.addEventListener('click', () => {
    try {
      const constraints = {
        searchMaxNumerator: parseRequiredBigInt(searchNumEl.value, 'searchMaxNumerator'),
        searchMaxDenominator: parseRequiredBigInt(searchDenEl.value, 'searchMaxDenominator'),
        order: orderEl.value,
      };

      const maxOdd = parseOptionalBigInt(maxOddEl.value);
      if (maxOdd !== undefined) {
        constraints.maxOddLimit = maxOdd;
      }

      const maxPrime = parseOptionalBigInt(maxPrimeEl.value);
      if (maxPrime !== undefined) {
        constraints.maxPrimeLimit = maxPrime;
      }

      const subgroupPrimes = parsePrimeList(subgroupEl.value);
      if (subgroupPrimes.length > 0) {
        constraints.subgroup = api.createPrimeBasis(subgroupPrimes);
      }

      const generated = api.generateJiIntervals(constraints);
      const rows = generated.map((ratio) => ratio.toFractionString());

      print(outEl, {
        constraints,
        count: rows.length,
        intervals: rows,
      });
    } catch (error) {
      outEl.textContent = `Error: ${error instanceof Error ? error.message : String(error)}`;
    }
  });
}

function wireSymbolicPlayground() {
  const baseEl = document.getElementById('symBase');
  const exponentEl = document.getElementById('symExponent');
  const mulRatioEl = document.getElementById('symMulRatio');
  const edStepsEl = document.getElementById('symEdSteps');
  const edDivisionsEl = document.getElementById('symEdDivisions');
  const edPeriodEl = document.getElementById('symEdPeriod');
  const periodEl = document.getElementById('symPeriod');
  const shiftEl = document.getElementById('symShift');
  const compareRepEl = document.getElementById('symCompareRep');
  const outEl = document.getElementById('symbolicOut');
  const buttonEl = document.getElementById('symbolicBtn');

  buttonEl.addEventListener('click', () => {
    try {
      const factors = [];

      const baseRatio = parseFractionStrict(baseEl.value);
      const exponent = parseRequiredBigInt(exponentEl.value, 'Exponent');
      const baseExpr = api.makeRationalExpr(baseRatio);
      const poweredBase = exponent === 1n ? baseExpr : api.makePowExpr(baseExpr, exponent);
      factors.push(poweredBase);

      const mulRatioRaw = mulRatioEl.value.trim();
      if (mulRatioRaw.length > 0) {
        factors.push(api.makeRationalExpr(parseFractionStrict(mulRatioRaw)));
      }

      const edStepsRaw = edStepsEl.value.trim();
      const edDivisionsRaw = edDivisionsEl.value.trim();
      const edPeriodRaw = edPeriodEl.value.trim();
      if (edStepsRaw.length > 0 || edDivisionsRaw.length > 0 || edPeriodRaw.length > 0) {
        const edSteps = parseRequiredBigInt(edStepsRaw, 'ED steps');
        const edDivisions = parseRequiredBigInt(edDivisionsRaw, 'ED divisions');
        const edPeriod = parseFractionStrict(edPeriodRaw);
        factors.push(api.makeEdStepExpr(edSteps, edDivisions, edPeriod));
      }

      const expr = factors.length === 1 ? factors[0] : api.makeMulExpr(factors);
      const canonicalExpr = api.canonicalizeIntervalExpr(expr);
      const exprKey = api.intervalExprStructuralKey(canonicalExpr);
      const exprHash = api.stableHashIntervalExpr(canonicalExpr);

      const periodExpr = api.makeRationalExpr(parseFractionStrict(periodEl.value));
      const shift = parseRequiredBigInt(shiftEl.value, 'Shift amount');
      const shifted = api.applyPeriodShift(canonicalExpr, periodExpr, shift);

      const classA = api.createSymbolicPeriodClass(periodExpr, canonicalExpr, shift);

      const compareRepRaw = compareRepEl.value.trim();
      let periodClassComparison = null;
      if (compareRepRaw.length > 0) {
        const compareRepExpr = api.makeRationalExpr(parseFractionStrict(compareRepRaw));
        const classB = api.createSymbolicPeriodClass(periodExpr, compareRepExpr, shift);
        periodClassComparison = {
          representativeA: api.intervalExprStructuralKey(classA.representative),
          representativeB: api.intervalExprStructuralKey(classB.representative),
          ordering: api.compareSymbolicPeriodClass(classA, classB),
        };
      }

      const reversedExpr =
        factors.length > 1 ? api.makeMulExpr([...factors].reverse()) : canonicalExpr;

      print(outEl, {
        expressionKey: exprKey,
        expressionHash: exprHash,
        canonicalExpression: canonicalExpr,
        shiftedExpressionKey: api.intervalExprStructuralKey(shifted),
        equalsReversedMultiply: api.equalIntervalExpr(canonicalExpr, reversedExpr),
        periodClassComparison,
      });
    } catch (error) {
      outEl.textContent = `Error: ${error instanceof Error ? error.message : String(error)}`;
    }
  });
}

function wirePhase4Lab() {
  const presetEl = document.getElementById('p4Preset');
  const modeEl = document.getElementById('p4InputMode');
  const fractionEl = document.getElementById('p4Fraction');
  const decimalEl = document.getElementById('p4Decimal');
  const centsEl = document.getElementById('p4Cents');
  const stepsEl = document.getElementById('p4Steps');
  const divisionsEl = document.getElementById('p4Divisions');
  const periodEl = document.getElementById('p4Period');

  const precisionKindEl = document.getElementById('p4PrecisionKind');
  const precisionValueEl = document.getElementById('p4PrecisionValue');
  const roundingEl = document.getElementById('p4Rounding');

  const fitDivisionsEl = document.getElementById('p4FitDivisions');
  const fitPeriodEl = document.getElementById('p4FitPeriod');
  const maxDenEl = document.getElementById('p4MaxDen');
  const maxNumEl = document.getElementById('p4MaxNum');
  const tolKindEl = document.getElementById('p4TolKind');
  const tolValueEl = document.getElementById('p4TolValue');

  const outEl = document.getElementById('phase4Out');
  const buttonEl = document.getElementById('phase4Btn');

  const presetMap = {
    custom: null,
    fraction_3_2: {
      mode: 'fraction',
      fraction: '3/2',
      decimal: '1.5',
      cents: '702c',
      steps: '7',
      divisions: '12',
      period: '2/1',
      precisionKind: 'fixed',
      precisionValue: '6',
      rounding: 'halfEven',
      fitDivisions: '12',
      fitPeriod: '2/1',
      maxDen: '64',
      maxNum: '',
      tolKind: 'abs',
      tolValue: '0.001',
    },
    ed_7_12_2_1: {
      mode: 'edStep',
      fraction: '3/2',
      decimal: '1.5',
      cents: '702c',
      steps: '7',
      divisions: '12',
      period: '2/1',
      precisionKind: 'fixed',
      precisionValue: '6',
      rounding: 'halfEven',
      fitDivisions: '12',
      fitPeriod: '2/1',
      maxDen: '64',
      maxNum: '',
      tolKind: 'abs',
      tolValue: '0.002',
    },
    ed_1_2_9_4: {
      mode: 'edStep',
      fraction: '3/2',
      decimal: '1.5',
      cents: '702c',
      steps: '1',
      divisions: '2',
      period: '9/4',
      precisionKind: 'fixed',
      precisionValue: '8',
      rounding: 'halfEven',
      fitDivisions: '12',
      fitPeriod: '2/1',
      maxDen: '64',
      maxNum: '',
      tolKind: 'abs',
      tolValue: '0.0001',
    },
  };

  function syncModeInputs() {
    const isFraction = modeEl.value === 'fraction';
    const isEdStep = modeEl.value === 'edStep';
    const isDecimal = modeEl.value === 'decimalRatio';
    const isCents = modeEl.value === 'cents';
    fractionEl.disabled = !isFraction;
    decimalEl.disabled = !isDecimal;
    centsEl.disabled = !isCents;
    stepsEl.disabled = !isEdStep;
    divisionsEl.disabled = !isEdStep;
    periodEl.disabled = !isEdStep;
  }

  function applyPreset() {
    const preset = presetMap[presetEl.value];
    if (preset === null || preset === undefined) {
      syncModeInputs();
      return;
    }

    modeEl.value = preset.mode;
    fractionEl.value = preset.fraction;
    decimalEl.value = preset.decimal;
    centsEl.value = preset.cents;
    stepsEl.value = preset.steps;
    divisionsEl.value = preset.divisions;
    periodEl.value = preset.period;
    precisionKindEl.value = preset.precisionKind;
    precisionValueEl.value = preset.precisionValue;
    roundingEl.value = preset.rounding;
    fitDivisionsEl.value = preset.fitDivisions;
    fitPeriodEl.value = preset.fitPeriod;
    maxDenEl.value = preset.maxDen;
    maxNumEl.value = preset.maxNum;
    tolKindEl.value = preset.tolKind;
    tolValueEl.value = preset.tolValue;
    syncModeInputs();
  }

  presetEl.addEventListener('change', applyPreset);
  modeEl.addEventListener('change', syncModeInputs);
  syncModeInputs();

  buttonEl.addEventListener('click', () => {
    try {
      let expr = null;
      let sourceNotation = null;
      if (modeEl.value === 'fraction') {
        expr = api.makeRationalExpr(parseFractionStrict(fractionEl.value));
        sourceNotation = {
          notation: 'fraction',
          value: fractionEl.value,
        };
      } else if (modeEl.value === 'edStep') {
        expr = api.makeEdStepExpr(
          parseRequiredBigInt(stepsEl.value, 'ED steps'),
          parseRequiredBigInt(divisionsEl.value, 'ED divisions'),
          parseFractionStrict(periodEl.value),
        );
      } else if (modeEl.value === 'decimalRatio') {
        sourceNotation = {
          notation: 'decimalRatio',
          value: decimalEl.value,
        };
      } else {
        sourceNotation = {
          notation: 'cents',
          value: centsEl.value,
        };
      }

      const precisionKind = precisionKindEl.value;
      const precisionValue = parseRequiredInteger(
        precisionValueEl.value,
        'Precision value',
        precisionKind === 'fixed' ? 0 : 1,
      );

      const format =
        precisionKind === 'fixed'
          ? {
              precision: { kind: 'fixed', decimals: precisionValue },
              rounding: roundingEl.value,
            }
          : {
              precision: { kind: 'sig', digits: precisionValue },
              rounding: roundingEl.value,
            };

      let decimal;
      let cents;
      let fitTarget;
      let expressionOutput = expr;

      const exactlyEvaluable =
        expr === null ? false : api.isIntervalExprExactlyEvaluable(expr);
      let exactResult = {
        exactlyEvaluable,
      };

      if (exactlyEvaluable) {
        const exactRatio = api.evaluateIntervalExprExactly(expr);
        const monzoAuto = api.toMonzoAutoBasis(exactRatio);
        const roundTrip = api.fromMonzoInBasis(monzoAuto.monzo);
        exactResult = {
          exactlyEvaluable,
          exactRatio: exactRatio.toFractionString(),
          monzoAutoBasis: monzoAuto.basis.primes.map((p) => p.toString()),
          monzoExponents: monzoAuto.monzo.exponents.map((e) => e.toString()),
          roundTripRatio: roundTrip.toFractionString(),
        };
      }

      if (expr !== null) {
        decimal = api.evaluateToDecimalRatio(expr, format);
        cents = api.evaluateToCents(expr, format);
        fitTarget = expr;
      } else {
        const notationInput = sourceNotation;
        if (notationInput === null) {
          throw new Error('No notation input was provided.');
        }

        const decimalConverted = api.convertIntervalNotation(
          notationInput,
          'decimalRatio',
          {
            format,
            centsSuffix: false,
          },
        );
        const centsConverted = api.convertIntervalNotation(notationInput, 'cents', {
          format,
          centsSuffix: false,
        });

        decimal = decimalConverted.approxValue;
        cents = centsConverted.approxValue;
        if (decimal === undefined || cents === undefined) {
          throw new Error('Notation conversion did not produce approximate outputs.');
        }

        fitTarget = api.parseNotation(notationInput.value, notationInput.notation).value;
        expressionOutput = notationInput;
        exactResult = {
          exactlyEvaluable: false,
          note: 'Universal notation input is approximate unless explicitly fit back to a fraction.',
        };
      }

      const nearestEd = api.fitNearestEdStep(fitTarget, {
        divisions: parseRequiredBigInt(fitDivisionsEl.value, 'Nearest-ED divisions'),
        period: parseFractionStrict(fitPeriodEl.value),
        format,
      });

      const rationalConstraints = {
        maxDenominator: parseRequiredBigInt(maxDenEl.value, 'Rational fit maxDenominator'),
      };
      const maxNumerator = parseOptionalBigInt(maxNumEl.value);
      if (maxNumerator !== undefined) {
        rationalConstraints.maxNumerator = maxNumerator;
      }

      const rationalFit = api.fitRationalApproximation(decimal, rationalConstraints, format);
      const rationalFitDecimal = api.evaluateToDecimalRatio(rationalFit.candidate, format);

      const tolerance = {
        kind: tolKindEl.value,
        value: parseRequiredDecimalString(tolValueEl.value, 'Tolerance'),
      };

      const compareToEdFit = api.compareApproxRatios(decimal, nearestEd.fittedRatio, {
        tolerance,
      });
      const compareToRationalFit = api.compareApproxRatios(decimal, rationalFitDecimal, {
        tolerance,
      });

      print(outEl, {
        expression: expressionOutput,
        exact: exactResult,
        universal: {
          decimalRatio: decimal,
          cents,
          centsText: `${cents.value}c`,
        },
        approximation: {
          nearestEd,
          rationalFit,
          rationalFitDecimal,
        },
        comparisons: {
          tolerance,
          decimalVsEdFit: compareToEdFit,
          decimalVsRationalFit: compareToRationalFit,
        },
      });
    } catch (error) {
      outEl.textContent = `Error: ${error instanceof Error ? error.message : String(error)}`;
    }
  });
}

function wireNotationBridge() {
  const fromEl = document.getElementById('bridgeFrom');
  const toEl = document.getElementById('bridgeTo');
  const inputEl = document.getElementById('bridgeInput');
  const precisionKindEl = document.getElementById('bridgePrecisionKind');
  const precisionValueEl = document.getElementById('bridgePrecisionValue');
  const roundingEl = document.getElementById('bridgeRounding');
  const maxDenEl = document.getElementById('bridgeMaxDen');
  const maxNumEl = document.getElementById('bridgeMaxNum');
  const centsSuffixEl = document.getElementById('bridgeCentsSuffix');
  const outEl = document.getElementById('bridgeOut');
  const buttonEl = document.getElementById('bridgeBtn');

  buttonEl.addEventListener('click', () => {
    try {
      const input = inputEl.value;
      const fromRaw = fromEl.value;
      const target = toEl.value;
      let sourceNotation = fromRaw;
      let parsed;

      if (fromRaw === 'auto') {
        parsed = api.parseNotationAuto(input);
        sourceNotation = parsed.notation;
      } else {
        parsed = api.parseNotation(input, sourceNotation);
      }

      const precisionKind = precisionKindEl.value;
      const precisionValue = parseRequiredInteger(
        precisionValueEl.value,
        'Precision value',
        precisionKind === 'fixed' ? 0 : 1,
      );
      const format =
        precisionKind === 'fixed'
          ? {
              precision: { kind: 'fixed', decimals: precisionValue },
              rounding: roundingEl.value,
            }
          : {
              precision: { kind: 'sig', digits: precisionValue },
              rounding: roundingEl.value,
            };

      const conversionInput = {
        notation: sourceNotation,
        value: input,
      };

      const options = {
        format,
        centsSuffix: centsSuffixEl.value === 'true',
      };
      const maxDenominatorRaw = maxDenEl.value.trim();
      if (maxDenominatorRaw.length > 0) {
        const rationalFit = {
          maxDenominator: parseRequiredBigInt(maxDenominatorRaw, 'Fit maxDenominator'),
        };
        const maxNumerator = parseOptionalBigInt(maxNumEl.value);
        if (maxNumerator !== undefined) {
          rationalFit.maxNumerator = maxNumerator;
        }
        options.rationalFit = rationalFit;
      }

      const converted = api.convertIntervalNotation(conversionInput, target, options);
      const formatted = api.formatNotation(conversionInput, target, options);
      const formattedDetailed = api.formatNotationDetailed(conversionInput, target, options);

      print(outEl, {
        sourceNotation,
        parsed,
        target,
        options,
        converted,
        formatted,
        formattedDetailed,
      });
    } catch (error) {
      outEl.textContent = `Error: ${error instanceof Error ? error.message : String(error)}`;
    }
  });
}

function wireCapabilitySnapshot() {
  const outEl = document.getElementById('capabilitiesOut');
  const buttonEl = document.getElementById('capabilitiesBtn');

  buttonEl.addEventListener('click', () => {
    try {
      const ratio = api.parseFraction('45/32');
      const monzo = api.toMonzoAutoBasis(ratio);
      const monzoRoundTrip = api.fromMonzoInBasis(monzo.monzo);

      const expr = api.makeMulExpr([
        api.makeRationalExpr(api.parseFraction('3/2')),
        api.makePowExpr(api.makeRationalExpr(api.parseFraction('5/4')), -1n),
      ]);
      const canonicalExpr = api.canonicalizeIntervalExpr(expr);
      const evaluatedExpr = api.evaluateIntervalExprExactly(canonicalExpr);

      const universalFormat = {
        precision: { kind: 'fixed', decimals: 6 },
        rounding: 'halfEven',
      };
      const universalDecimal = api.evaluateToDecimalRatio(canonicalExpr, universalFormat);
      const universalCents = api.evaluateToCents(canonicalExpr, universalFormat);

      const nearestEd = api.fitNearestEdStep(canonicalExpr, {
        divisions: 12n,
        period: api.parseFraction('2/1'),
        format: universalFormat,
      });

      const phase5Scale = api.buildScaleFromGenerator({
        generator: api.makeRationalExpr(api.parseFraction('3/2')),
        period: api.makeRationalExpr(api.parseFraction('2/1')),
        count: 7n,
        includeUnison: true,
        order: 'structural',
      });

      print(outEl, {
        phaseStatus: 'Implemented through Phase 5 (exact generator/scale construction included)',
        exactDomain: {
          parsedRatio: ratio.toFractionString(),
          jiClassification: api.classifyJiInterval(ratio),
          monzoAutoBasis: describeMonzo(monzo.monzo),
          monzoRoundTrip: monzoRoundTrip.toFractionString(),
        },
        symbolicDomain: {
          structuralKey: api.intervalExprStructuralKey(canonicalExpr),
          structuralHash: api.stableHashIntervalExpr(canonicalExpr),
          exactEvaluation: evaluatedExpr.toFractionString(),
        },
        universalAndApprox: {
          decimalRatio: universalDecimal,
          cents: universalCents,
          nearestEdFit: nearestEd,
        },
        phase5Scales: describeScale(phase5Scale),
      });
    } catch (error) {
      outEl.textContent = `Error: ${error instanceof Error ? error.message : String(error)}`;
    }
  });
}

function wirePhase5Lab() {
  const generatorEl = document.getElementById('p5Generator');
  const periodEl = document.getElementById('p5Period');
  const countEl = document.getElementById('p5Count');
  const includeUnisonEl = document.getElementById('p5IncludeUnison');
  const orderEl = document.getElementById('p5Order');
  const intervalsEl = document.getElementById('p5Intervals');

  const fromGeneratorBtn = document.getElementById('p5FromGeneratorBtn');
  const fromIntervalsBtn = document.getElementById('p5FromIntervalsBtn');
  const outEl = document.getElementById('p5Out');

  function readCommonOptions() {
    const generator = api.makeRationalExpr(parseFractionStrict(generatorEl.value));
    const period = api.makeRationalExpr(parseFractionStrict(periodEl.value));
    const count = parseRequiredBigInt(countEl.value, 'Generator count');
    const includeUnison = includeUnisonEl.value === 'true';
    const order = orderEl.value;

    return {
      generator,
      period,
      count,
      includeUnison,
      order,
    };
  }

  fromGeneratorBtn.addEventListener('click', () => {
    try {
      const options = readCommonOptions();
      const scale = api.buildScaleFromGenerator({
        generator: options.generator,
        period: options.period,
        count: options.count,
        includeUnison: options.includeUnison,
        order: options.order,
      });
      const stack = api.buildGeneratorStack({
        generator: options.generator,
        period: options.period,
        count: options.count,
        includeUnison: options.includeUnison,
        order: options.order,
      });

      print(outEl, {
        source: 'buildScaleFromGenerator',
        input: {
          generator: generatorEl.value.trim(),
          period: periodEl.value.trim(),
          count: options.count,
          includeUnison: options.includeUnison,
          order: options.order,
        },
        stackMembers: stack.members.map((member) => ({
          key: api.intervalExprStructuralKey(member),
          exactRatio: api.evaluateIntervalExprExactly(member).toFractionString(),
        })),
        scale: describeScale(scale),
      });
    } catch (error) {
      outEl.textContent = `Error: ${error instanceof Error ? error.message : String(error)}`;
    }
  });

  fromIntervalsBtn.addEventListener('click', () => {
    try {
      const options = readCommonOptions();
      const intervalRatios = parseFractionList(intervalsEl.value, 'Intervals list');
      const intervalExprs = intervalRatios.map((ratio) => api.makeRationalExpr(ratio));

      const scale = api.buildScaleFromIntervals({
        period: options.period,
        intervals: intervalExprs,
        includeUnison: options.includeUnison,
        order: options.order,
      });

      print(outEl, {
        source: 'buildScaleFromIntervals',
        input: {
          period: periodEl.value.trim(),
          intervals: intervalRatios.map((ratio) => ratio.toFractionString()),
          includeUnison: options.includeUnison,
          order: options.order,
        },
        scale: describeScale(scale),
      });
    } catch (error) {
      outEl.textContent = `Error: ${error instanceof Error ? error.message : String(error)}`;
    }
  });
}

wireInspector();
wireSubgroupCheck();
wireGenerator();
wireSymbolicPlayground();
wirePhase4Lab();
wireNotationBridge();
wireCapabilitySnapshot();
wirePhase5Lab();
bootstrap();
