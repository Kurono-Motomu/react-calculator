import { formatDisplayNumber, formatPlainNumber } from "./calculator.js";

const SUPERSCRIPT_DIGITS = {
  "-": "⁻",
  "+": "⁺",
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
};

export function toSuperscript(num) {
  return String(num)
    .split("")
    .map((ch) => SUPERSCRIPT_DIGITS[ch] ?? ch)
    .join("");
}

export const SI_PREFIXES = [
  { id: "p", symbol: "p", power10: -12, thName: "พิโค (pico)", enName: "pico" },
  { id: "n", symbol: "n", power10: -9, thName: "นาโน (nano)", enName: "nano" },
  { id: "u", symbol: "µ", power10: -6, thName: "ไมโคร (micro)", enName: "micro" },
  { id: "m", symbol: "m", power10: -3, thName: "มิลลิ (milli)", enName: "milli" },
  { id: "c", symbol: "c", power10: -2, thName: "เซนติ (centi)", enName: "centi" },
  { id: "base", symbol: "", power10: 0, thName: "หน่วยฐาน (base)", enName: "base" },
  { id: "k", symbol: "k", power10: 3, thName: "กิโล (kilo)", enName: "kilo" },
  { id: "M", symbol: "M", power10: 6, thName: "เมกะ (mega)", enName: "mega" },
  { id: "G", symbol: "G", power10: 9, thName: "กิกะ (giga)", enName: "giga" },
  { id: "T", symbol: "T", power10: 12, thName: "เทระ (tera)", enName: "tera" },
];

const ENGINEERING_PREFIX_BY_EXP = new Map(
  SI_PREFIXES.filter((p) => p.power10 % 3 === 0).map((p) => [p.power10, p]),
);

export const BASE_UNIT_SYMBOLS = [
  { symbol: "s", label: "s (วินาที)" },
  { symbol: "m", label: "m (เมตร)" },
  { symbol: "Hz", label: "Hz (เฮิรตซ์)" },
  { symbol: "V", label: "V (โวลต์)" },
  { symbol: "A", label: "A (แอมแปร์)" },
  { symbol: "W", label: "W (วัตต์)" },
  { symbol: "Ω", label: "Ω (โอห์ม)" },
  { symbol: "F", label: "F (ฟารัด)" },
  { symbol: "g", label: "g (กรัม)" },
];

export const SI_UNIT_CATEGORIES = [
  {
    id: "time",
    label: "เวลา (s ↔ ms)",
    defaultFrom: "s",
    defaultTo: "ms",
    units: [
      { id: "ns", symbol: "ns", name: "นาโนวินาที", power10: -9, factor: 1e-9 },
      { id: "us", symbol: "µs", name: "ไมโครวินาที", power10: -6, factor: 1e-6 },
      { id: "ms", symbol: "ms", name: "มิลลิวินาที", power10: -3, factor: 1e-3 },
      { id: "s", symbol: "s", name: "วินาที", power10: 0, factor: 1 },
      { id: "min", symbol: "min", name: "นาที", factor: 60 },
      { id: "hr", symbol: "hr", name: "ชั่วโมง", factor: 3600 },
    ],
  },
  {
    id: "si_prefix",
    label: "คำอุปสรรค SI (10ⁿ)",
    defaultFrom: "base",
    defaultTo: "m",
    supportsBaseSymbol: true,
    units: SI_PREFIXES.map((p) => ({
      id: p.id,
      symbol: p.symbol,
      name: p.thName,
      power10: p.power10,
      factor: Math.pow(10, p.power10),
    })),
  },
  {
    id: "frequency",
    label: "ความถี่ (Hz / MHz)",
    defaultFrom: "kHz",
    defaultTo: "Hz",
    units: [
      { id: "Hz", symbol: "Hz", name: "เฮิรตซ์", power10: 0, factor: 1 },
      { id: "kHz", symbol: "kHz", name: "กิโลเฮิรตซ์", power10: 3, factor: 1e3 },
      { id: "MHz", symbol: "MHz", name: "เมกะเฮิรตซ์", power10: 6, factor: 1e6 },
      { id: "GHz", symbol: "GHz", name: "กิกะเฮิรตซ์", power10: 9, factor: 1e9 },
    ],
  },
  {
    id: "length",
    label: "ความยาว (m / mm)",
    defaultFrom: "m",
    defaultTo: "mm",
    units: [
      { id: "nm", symbol: "nm", name: "นาโนเมตร", power10: -9, factor: 1e-9 },
      { id: "um", symbol: "µm", name: "ไมโครเมตร", power10: -6, factor: 1e-6 },
      { id: "mm", symbol: "mm", name: "มิลลิเมตร", power10: -3, factor: 1e-3 },
      { id: "cm", symbol: "cm", name: "เซนติเมตร", power10: -2, factor: 1e-2 },
      { id: "m", symbol: "m", name: "เมตร", power10: 0, factor: 1 },
      { id: "km", symbol: "km", name: "กิโลเมตร", power10: 3, factor: 1e3 },
    ],
  },
  {
    id: "mass",
    label: "มวล (kg / g / mg)",
    defaultFrom: "g",
    defaultTo: "mg",
    units: [
      { id: "ug", symbol: "µg", name: "ไมโครกรัม", power10: -6, factor: 1e-6 },
      { id: "mg", symbol: "mg", name: "มิลลิกรัม", power10: -3, factor: 1e-3 },
      { id: "g", symbol: "g", name: "กรัม", power10: 0, factor: 1 },
      { id: "kg", symbol: "kg", name: "กิโลกรัม", power10: 3, factor: 1e3 },
      { id: "t", symbol: "t", name: "ตัน", power10: 6, factor: 1e6 },
    ],
  },
];

export function getUnitCategory(categoryId) {
  return SI_UNIT_CATEGORIES.find((c) => c.id === categoryId) || SI_UNIT_CATEGORIES[0];
}

export function getDisplayUnitSymbol(unit, categoryId, baseSymbol = "s") {
  if (!unit) return "";
  if (categoryId === "si_prefix") {
    return `${unit.symbol}${baseSymbol}`;
  }
  return unit.symbol;
}

/**
 * Convert between any two units in a compatible SI category.
 * Uses exact base-10 exponent differences when both units are pure SI powers.
 */
export function convertCategoryUnit(amount, fromId, toId, categoryId) {
  if (!Number.isFinite(amount)) return null;
  const category = getUnitCategory(categoryId);
  const fromUnit = category.units.find((u) => u.id === fromId);
  const toUnit = category.units.find((u) => u.id === toId);
  if (!fromUnit || !toUnit) return null;

  let raw;
  if (typeof fromUnit.power10 === "number" && typeof toUnit.power10 === "number") {
    const expDiff = fromUnit.power10 - toUnit.power10;
    raw = amount * Math.pow(10, expDiff);
  } else {
    raw = (amount * fromUnit.factor) / toUnit.factor;
  }

  if (!Number.isFinite(raw)) return null;
  const cleaned = Object.is(raw, -0) ? 0 : Number(raw.toPrecision(12));
  return Object.is(cleaned, -0) ? 0 : cleaned;
}

/**
 * Format a numeric value in scientific notation (a × 10ⁿ) and find the closest
 * engineering SI prefix (10⁻³ milli, 10⁻⁶ micro, 10³ kilo, etc.).
 */
export function formatScientificAndSi(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num === 0) return null;

  const exp = Math.floor(Math.log10(Math.abs(num)));
  const mantissaRaw = num / Math.pow(10, exp);
  const mantissa = Number(mantissaRaw.toPrecision(8));

  const sciText = `${formatDisplayNumber(mantissa, 6)} × 10${toSuperscript(exp)}`;

  const engExp = Math.max(-12, Math.min(12, Math.floor(exp / 3) * 3));
  const prefix = ENGINEERING_PREFIX_BY_EXP.get(engExp);
  let siHint = null;

  if (prefix) {
    const scaled = Number((num / Math.pow(10, engExp)).toPrecision(8));
    siHint = {
      symbol: prefix.symbol,
      power10: prefix.power10,
      thName: prefix.thName,
      scaledValue: scaled,
      scaledDisplay: formatDisplayNumber(scaled, 6),
      scaledPlain: formatPlainNumber(scaled, 8),
    };
  }

  return {
    mantissa,
    exponent: exp,
    sciText,
    siHint,
  };
}
