/**
 * Engineering numeric parser and tolerance-based answer grader.
 */

export interface NumericGradeResult {
  valid: boolean;
  correct: boolean;
  parsedValue: number | null;
  errorPercent: number | null;
  feedback: string;
}

const SI_PREFIX_FACTORS: Record<string, number> = {
  p: 1e-12,
  n: 1e-9,
  u: 1e-6,
  µ: 1e-6, // U+00B5 micro sign
  μ: 1e-6, // U+03BC Greek mu
  m: 1e-3,
  k: 1e3,
  K: 1e3,
  M: 1e6,
  G: 1e9,
};

/**
 * Known electrical/mechanical engineering unit tokens (longest-first matching).
 * Case-insensitive fallback is handled carefully so SI prefixes stay case-sensitive.
 */
const KNOWN_UNITS = new Set([
  'ohms',
  'ohm',
  'ω',
  'Ω',
  'Ω',
  'v',
  'a',
  'w',
  'va',
  'var',
  'hz',
  'f',
  'h',
  's',
  'sec',
  'secs',
  'second',
  'seconds',
  'min',
  'mins',
  'hr',
  'hrs',
  'rad',
  'rads',
  'rad/s',
  'deg',
  'degs',
  'degree',
  'degrees',
  '°',
  '°c',
  '%',
  'wb',
  't',
  'j',
  'c',
  'siemens',
  'rpm',
  'rev/min',
  'r/min',
  'rps',
  'rev/s',
  'db',
  'nm',
  'n·m',
  'n-m',
  'n.m',
  'at',
  'a-t',
  'a·t',
  'at/m',
  'a/m',
  'v/m',
  'a/s',
  'v/s',
  'wb/a',
  'wb/m2',
  'wb/m^2',
  'wb/m²',
  'at/wb',
  's/m',
  'ω/m',
  'ω·m',
  'ohm/m',
  'ohm-m',
  'ohm·m',
  'c/s',
  'j/s',
  'wh',
  'kwh',
  'ah',
  'mwh',
]);

function normalizeUnitToken(raw: string): string {
  return raw
    .trim()
    .replace(/Ω/g, 'Ω')
    .replace(/μ/g, 'µ')
    .replace(/·/g, '·');
}

function isKnownUnit(token: string): boolean {
  if (!token) return true;
  const norm = normalizeUnitToken(token);
  if (KNOWN_UNITS.has(norm)) return true;
  if (KNOWN_UNITS.has(norm.toLowerCase())) return true;
  // Exact single-letter uppercase S (siemens) or common case variants
  if (norm === 'S') return true;
  return false;
}

/**
 * Strip valid comma thousands separators (e.g. "4,700" -> "4700", "1,234,567.89" -> "1234567.89").
 * Rejects malformed comma patterns like "1,2".
 */
function stripThousandsCommas(numStr: string): string | null {
  if (!numStr.includes(',')) return numStr;
  if (!/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(numStr)) {
    return null;
  }
  return numStr.replace(/,/g, '');
}

/**
 * Resolve optional SI prefix + optional trailing unit string to a scale factor.
 * Returns null if the suffix contains unrecognized unit text.
 */
function parseSuffixFactor(rawSuffix: string): number | null {
  const suffix = rawSuffix.trim();
  if (!suffix) return 1;

  // Normalize Ω alias (U+2126 -> U+03A9)
  const clean = suffix.replace(/Ω/g, 'Ω');

  // Direct unit match without SI prefix (check multi-char and exact units first)
  // Special case: standalone 'm', 'M', 'G', 'K', 'k', 'u', 'µ', 'μ', 'n', 'p' act as SI prefixes.
  if (clean.length === 1 && Object.prototype.hasOwnProperty.call(SI_PREFIX_FACTORS, clean)) {
    return SI_PREFIX_FACTORS[clean];
  }

  // Exact match on known unit without prefix (e.g. "V", "A", "Ω", "ohm", "Hz", "rpm", "%", "°", "S", "T", "H", "F", "W", "C", "J", "s")
  if (isKnownUnit(clean)) {
    return 1;
  }

  // Otherwise try 1-char SI prefix followed by a known unit (e.g. "kΩ", "mA", "µF", "uF", "MHz", "mWb", "mohm", "ms", "kW", "kWh", "kVA")
  const firstChar = clean[0];
  if (Object.prototype.hasOwnProperty.call(SI_PREFIX_FACTORS, firstChar)) {
    const rest = clean.slice(1).trim();
    if (rest.length > 0 && isKnownUnit(rest)) {
      return SI_PREFIX_FACTORS[firstChar];
    }
  }

  return null;
}

/**
 * Parse an engineering number string into its base SI numeric value.
 * Supports SI prefixes (p, n, u/µ/μ, m, k/K, M, G), scientific notation,
 * simple fractions, comma thousands separators, and trailing engineering units.
 */
export function parseEngineeringNumber(input: string): number | null {
  if (typeof input !== 'string') return null;

  // Normalize Unicode minus/en-dash signs and trim outer whitespace
  let s = input.trim().replace(/[−–]/g, '-');
  if (!s) return null;

  // Reject explicit NaN / Infinity text early
  if (/^(?:[+-])?(?:nan|inf|infinity)$/i.test(s)) {
    return null;
  }

  // 1) Try simple fraction format: "<num> / <den> [optional prefix/unit]"
  const fractionMatch = s.match(
    /^([+-]?(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d*)?|\.\d+))\s*\/\s*([+-]?(?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d*)?|\.\d+))\s*(.*)$/,
  );
  if (fractionMatch) {
    const [, rawNum, rawDen, rawSuffix] = fractionMatch;
    const cleanNum = stripThousandsCommas(rawNum);
    const cleanDen = stripThousandsCommas(rawDen);
    if (cleanNum === null || cleanDen === null) return null;
    const num = Number(cleanNum);
    const den = Number(cleanDen);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) {
      return null;
    }
    const factor = parseSuffixFactor(rawSuffix);
    if (factor === null) return null;
    const result = (num / den) * factor;
    return Number.isFinite(result) ? (result === 0 ? 0 : result) : null;
  }

  // 2) Standard decimal or scientific notation + optional SI prefix/unit suffix
  const numMatch = s.match(
    /^([+-]?(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*(.*)$/,
  );
  if (!numMatch) return null;

  const [, rawMantissa, rawSuffix] = numMatch;

  // Strip commas only from the base part before any exponent
  const expSplit = rawMantissa.split(/[eE]/);
  const cleanBase = stripThousandsCommas(expSplit[0]);
  if (cleanBase === null) return null;
  const numericStr = expSplit.length === 2 ? `${cleanBase}e${expSplit[1]}` : cleanBase;

  const baseValue = Number(numericStr);
  if (!Number.isFinite(baseValue)) return null;

  const factor = parseSuffixFactor(rawSuffix);
  if (factor === null) return null;

  const result = baseValue * factor;
  if (!Number.isFinite(result)) return null;
  return result === 0 ? 0 : result;
}

/**
 * Grade a student's engineering numeric response against an expected base SI value.
 */
export function gradeNumericAnswer(
  input: string,
  expected: number,
  tolerancePercent = 2.5,
): NumericGradeResult {
  const parsedValue = parseEngineeringNumber(input);

  if (parsedValue === null) {
    return {
      valid: false,
      correct: false,
      parsedValue: null,
      errorPercent: null,
      feedback:
        'Enter a valid number (supports SI prefixes like k, M, m, µ, n, p, scientific notation, fractions, and units).',
    };
  }

  if (!Number.isFinite(expected)) {
    return {
      valid: true,
      correct: false,
      parsedValue,
      errorPercent: null,
      feedback: 'Expected value is not finite.',
    };
  }

  const tol = Math.max(0, tolerancePercent);

  if (Math.abs(expected) < 1e-15) {
    const absErr = Math.abs(parsedValue);
    const correct = absErr <= 1e-4;
    return {
      valid: true,
      correct,
      parsedValue,
      errorPercent: absErr === 0 ? 0 : null,
      feedback: correct
        ? 'Correct!'
        : `Not quite. Expected 0, got ${parsedValue}.`,
    };
  }

  const errorPercent = Math.abs((parsedValue - expected) / expected) * 100;
  const correct = errorPercent <= tol + 1e-9;

  if (correct) {
    const msg =
      errorPercent < 0.05
        ? 'Exact match!'
        : `Correct! Within ${errorPercent.toFixed(2)}% (tolerance ±${tol}%).`;
    return {
      valid: true,
      correct: true,
      parsedValue,
      errorPercent,
      feedback: msg,
    };
  }

  const direction = parsedValue > expected ? 'high' : 'low';
  return {
    valid: true,
    correct: false,
    parsedValue,
    errorPercent,
    feedback: `Too ${direction} (${errorPercent.toFixed(1)}% off; tolerance is ±${tol}%). Check SI prefix or sign.`,
  };
}
