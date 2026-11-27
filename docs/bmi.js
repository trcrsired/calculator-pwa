// Body Mass Index (BMI) — adult WHO categories, pure float64 arithmetic.
// No DOM, no storage, no big integers.  The UI only formats these numbers.

export const CATEGORIES = [
  { key: "underweight", from: 0, to: 18.5 },
  { key: "normal", from: 18.5, to: 25 },
  { key: "overweight", from: 25, to: 30 },
  { key: "obese", from: 30, to: Infinity },
];

export const HEALTHY_LOW = 18.5;
export const HEALTHY_HIGH = 24.9;
export const TARGET_BMI = 22;

function positive(value, name) {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number) || number <= 0) throw new Error(`${name} must be a positive number`);
  return number;
}

// Weight and height are always converted to kg and metres before use.
export function bmi(weightKg, heightM) {
  const kg = positive(weightKg, "weight");
  const m = positive(heightM, "height");
  return kg / (m * m);
}

export function categoryFor(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error("invalid BMI");
  return CATEGORIES.find((c) => number >= c.from && number < c.to) || CATEGORIES[CATEGORIES.length - 1];
}

export function healthyWeightRange(heightM, low = HEALTHY_LOW, high = HEALTHY_HIGH) {
  const m = positive(heightM, "height");
  return { low: low * m * m, high: high * m * m };
}

export function weightForBmi(heightM, target = TARGET_BMI) {
  return positive(target, "target BMI") * positive(heightM, "height") ** 2;
}

export function toKilograms(value, unit) {
  const number = positive(value, "weight");
  if (unit === "kg") return number;
  if (unit === "lb") return number * 0.45359237;
  throw new Error(`unknown weight unit: ${unit}`);
}

export function toMeters(value, unit, inches = 0) {
  if (unit === "m" || unit === "cm") {
    const number = positive(value, "height");
    return unit === "cm" ? number / 100 : number;
  }
  if (unit === "ft") {
    const feet = positive(value, "height");
    const extra = Number(inches) || 0;
    if (extra < 0 || extra >= 12) throw new Error("inches must be between 0 and 12");
    return feet * 0.3048 + extra * 0.0254;
  }
  throw new Error(`unknown height unit: ${unit}`);
}

// Returns a full result for one imperial-sized set of inputs.
export function analyze({ weight, height, system = "metric", inches = 0 }) {
  const kg = system === "imperial" ? toKilograms(weight, "lb") : toKilograms(weight, "kg");
  const meters = system === "imperial" ? toMeters(height, "ft", inches) : toMeters(height, "cm");
  const value = bmi(kg, meters);
  const range = healthyWeightRange(meters);
  return {
    kilograms: kg,
    meters,
    value,
    category: categoryFor(value),
    range: system === "imperial"
      ? { low: range.low / 0.45359237, high: range.high / 0.45359237 }
      : range,
    target: system === "imperial"
      ? weightForBmi(meters) / 0.45359237
      : weightForBmi(meters),
    // Position of the marker on a 0..40 BMI scale, clipped to the track.
    percent: Math.max(0, Math.min(100, (value / 40) * 100)),
  };
}
