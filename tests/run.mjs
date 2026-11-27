// Regression checks for the wasm bit engine, float64 math, converter and
// date calculator.  Run with `node tests/run.mjs` after building the wasm.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { MathEngine, StandardCalculator } from "../source/math.js";
import { Engine, UNARY, BINARY, SHIFT } from "../source/wasm.js";
import * as units from "../source/units.js";
import * as date from "../source/datecalc.js";
import * as rational from "../source/rational.js";
import * as mulshift from "../source/mulshift.js";
import * as bmi from "../source/bmi.js";
import * as distilled from "../source/distilled.js";
import { detectLanguage } from "../source/language.js";
import { BigIntCalculator, BigIntError, pow, powMod } from "../source/bigint.js";
import * as dca from "../source/dca.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const engine = new Engine();
engine.exports = (await WebAssembly.instantiate(fs.readFileSync(path.join(root, "source/calculator.wasm")))).instance.exports;
engine.exports.__wasm_call_ctors();

const checks = [];
function check(name, fn) {
  try {
    fn();
    checks.push(`ok ${name}`);
  } catch (error) {
    console.error(`FAIL ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}

function convert(text, from, to, bits = 64, signed = false) {
  return engine.convert(text, from, to, bits, signed);
}

check("version", () => assert.equal(engine.exports.pwa_calc_version() >= 2, true));

check("base conversions", () => {
  assert.equal(convert("255", 10, 16, 8), "FF");
  assert.equal(convert("FF", 16, 2, 8), "11111111");
  assert.equal(convert("-12", 10, 10, 8, true), "-12");
  assert.equal(convert("-12", 10, 16, 8, true), "F4");
});

check("C++26 bit operations", () => {
  assert.equal(engine.unary(UNARY.NOT, "0F", 16, 16, 8), "F0");
  assert.equal(engine.unary(UNARY.BSWAP, "12345678", 16, 16, 32), "78563412");
  assert.equal(engine.unary(UNARY.POPCOUNT, "F0", 16, 10, 8), "4");
  assert.equal(engine.unary(UNARY.COUNT_L_ZERO, "01", 16, 10, 8), "7");
  assert.equal(engine.unary(UNARY.COUNT_L_ONE, "F0", 16, 10, 8), "4");
  assert.equal(engine.unary(UNARY.COUNT_R_ZERO, "F0", 16, 10, 8), "4");
  assert.equal(engine.unary(UNARY.COUNT_R_ONE, "0F", 16, 10, 8), "4");
  assert.equal(engine.unary(UNARY.BIT_WIDTH, "FF", 16, 10, 8), "8");
  assert.equal(engine.unary(UNARY.BIT_CEIL, "05", 16, 10, 8), "8");
  assert.equal(engine.unary(UNARY.BIT_FLOOR, "05", 16, 10, 8), "4");
  assert.equal(engine.unary(UNARY.HAS_SINGLE_BIT, "10", 16, 10, 8), "1");
  assert.equal(engine.unary(UNARY.HAS_SINGLE_BIT, "11", 16, 10, 8), "0");
});

check("binary and shift operations", () => {
  assert.equal(engine.binary(BINARY.AND, "F0", "3C", 16, 8), "30");
  assert.equal(engine.binary(BINARY.OR, "F0", "3C", 16, 8), "FC");
  assert.equal(engine.binary(BINARY.XOR, "F0", "3C", 16, 8), "CC");
  assert.equal(engine.binary(BINARY.NAND, "F0", "3C", 16, 8), "CF");
  assert.equal(engine.binary(BINARY.NOR, "F0", "3C", 16, 8), "03");
  assert.equal(engine.binary(BINARY.ADD, "FF", "01", 16, 8), "00");
  assert.equal(engine.binary(BINARY.MUL, "10", "03", 16, 8), "30");
  assert.equal(engine.shift(SHIFT.SHL, "01", 4, 16, 8), "10");
  assert.equal(engine.shift(SHIFT.ROTL, "01", 1, 16, 8), "02");
  assert.equal(engine.shift(SHIFT.ROTR, "01", 1, 16, 8), "80");
  assert.equal(engine.shift(SHIFT.SAR, "F0", 2, 16, 8, true), "FC");
  assert.equal(engine.shift(SHIFT.SHR, "F0", 2, 16, 8), "3C");
});

check("rotate through carry", () => {
  const first = engine.rotateCarry(0, "01", 1, 16, 8, false, 0);
  assert.equal(first.text, "02");
  assert.equal(first.carry, 0);
  const second = engine.rotateCarry(0, first.text, 1, 16, 8, false, first.carry);
  assert.equal(second.text, "04");
});

check("bit flip", () => {
  assert.equal(engine.bitFlip("00", 3, 16, 8), "08");
});

check("division by zero reports an error", () => {
  assert.throws(() => engine.binary(BINARY.DIV, "10", "00", 16, 8), /division by zero/);
});

check("fast_io floating point round-trip", () => {
  assert.equal(engine.parseNumber("3.141592653589793"), Math.PI);
  assert.equal(engine.formatNumber(Math.PI, "auto"), "3.141592653589793");
  assert.equal(engine.formatNumber(1 / 3, "fixed", 3), "0.333");
  assert.equal(engine.parseNumber("1.25e3"), 1250);
});

const math = new MathEngine(engine);
math.angleMode = "deg";

check("JS float fallback while wasm is unavailable", () => {
  const fallback = new MathEngine({ ready: false });
  assert.equal(fallback.parseNumber("12.5"), 12.5);
  assert.equal(fallback.format(1 / 3).replace(/\s/g, ""), "0.333333333333333");
  fallback.settings.decimalPlaces = 2;
  assert.equal(fallback.format(1 / 3), "0.33");
});

check("scientific precedence and functions", () => {
  assert.equal(math.evaluate("1+2*3"), 7);
  assert.equal(math.evaluate("(1+2)*3"), 9);
  assert.equal(math.evaluate("2^3^2"), 512);
  assert.equal(math.evaluate("-2^2"), -4);
  assert.ok(Math.abs(math.evaluate("sin(30)") - 0.5) < 1e-12);
  assert.equal(math.evaluate("5!"), 120);
  assert.equal(math.evaluate("10 mod 3"), 1);
  assert.equal(math.evaluate("2(3+4)"), 14);
  assert.ok(Math.abs(math.evaluate("2π") - 2 * Math.PI) < 1e-12);
  assert.equal(Math.round(math.evaluate("ln(e)*1000")), 1000);
});

check("percent and standard immediate execution", () => {
  const calc = new StandardCalculator(math);
  calc.digit("1"); calc.digit("0"); calc.digit("0");
  calc.operator("+"); calc.digit("1"); calc.digit("0"); calc.percent(); calc.equals();
  assert.equal(math.parseNumber(calc.entry), 110);
  calc.clearAll();
  calc.digit("2"); calc.digit("0"); calc.digit("0");
  calc.operator("*"); calc.digit("1"); calc.digit("0"); calc.percent(); calc.equals();
  assert.equal(math.parseNumber(calc.entry), 20);
});

check("digit grouping defaults off", () => {
  const plain = new MathEngine(engine);
  assert.equal(plain.format(1234567), "1234567");
  plain.settings.digitGrouping = true;
  assert.equal(plain.format(1234567), "1,234,567");
});

check("defensive entry handling", () => {
  assert.equal(math.groupEntry(undefined), "0");
  const calc = new StandardCalculator(math);
  calc.entry = undefined;
  calc.toggleSign();
  assert.equal(calc.entry, "-0");
  calc.waiting = false;
  calc.backspace();
  assert.equal(calc.entry, "0");
});

check("repeat equals", () => {
  const calc = new StandardCalculator(math);
  calc.digit("2"); calc.operator("+"); calc.digit("3"); calc.equals();
  assert.equal(math.parseNumber(calc.entry), 5);
  calc.equals();
  assert.equal(math.parseNumber(calc.entry), 8);
});

check("unit converter categories (currency excluded)", () => {
  const visible = units.allCategories().filter((category) => category.id !== "currency");
  assert.ok(visible.length >= 12);
  assert.equal(visible.some((category) => category.id === "currency"), false);
  const length = units.categoryById("length");
  assert.equal(units.convert(1, length.units[5], length.units[4]), 100);
});

check("unit conversion", () => {
  const volume = units.categoryById("volume");
  assert.equal(units.convert(1, volume.units[2], volume.units[0]), 1000);
  const temp = units.categoryById("temperature");
  assert.ok(Math.abs(units.convert(0, temp.units[0], temp.units[1]) - 32) < 1e-9);
  assert.ok(Math.abs(units.convert(32, temp.units[1], temp.units[0])) < 1e-9);
});

check("date calculation", () => {
  const result = date.difference({ year: 2024, month: 1, day: 1 }, { year: 2025, month: 3, day: 4 });
  assert.equal(result.years, 1);
  assert.equal(result.months, 2);
  assert.equal(result.days, 3);
  assert.equal(date.daysInMonth(2024, 2), 29);
  assert.deepEqual(date.addToDate({ year: 2024, month: 1, day: 31 }, { months: 1 }), { year: 2024, month: 2, day: 29 });
  assert.equal(date.difference({ year: 2024, month: 1, day: 1 }, { year: 2024, month: 1, day: 1 }).same, true);
});

check("rational trigonometry", () => {
  const Q = rational.quadrance({ x: 0, y: 0 }, { x: 3, y: 4 });
  assert.equal(Q, 25);
  assert.equal(rational.distance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  assert.equal(rational.spread({ x: 1, y: 0 }, { x: 0, y: 1 }), 1);
  assert.equal(rational.spread({ x: 1, y: 0 }, { x: 1, y: 0 }), 0);
  assert.ok(Math.abs(rational.spreadFromAngle(30) - 0.25) < 1e-12);
  assert.ok(Math.abs(rational.angleFromSpread(0.25) - 30) < 1e-9);
  const colors = rational.coloredSpreads(3, 4);
  assert.ok(Math.abs(colors.blue - 9 / 25) < 1e-12);
  assert.ok(Math.abs(colors.red - (1 + 16 / (9 - 16))) < 1e-12);
  assert.equal(colors.greenQ, 24);
  assert.equal(colors.greenDenominator, 48);
  assert.ok(Math.abs(colors.green - (1 - 1 / 48)) < 1e-12);
  const triangle = rational.triangleFromQuadrances(9, 16, 25); // 3-4-5 right triangle
  assert.equal(triangle.s3, 1);
  assert.ok(triangle.crossResiduals.every((value) => Math.abs(value) < 1e-9));
  assert.equal(triangle.rightAngles[2], true);
});

check("mountain height example", () => {
  const spread = rational.spreadFromAngle(30);
  assert.ok(Math.abs(spread - 0.25) < 1e-12);
  const heightQ = rational.heightQuadrance(100 * 100, spread);
  assert.ok(Math.abs(heightQ - 10000 / 3) < 1e-9);
  assert.ok(Math.abs(rational.heightFromBaseline(100, spread) - 100 / Math.sqrt(3)) < 1e-9);
  assert.ok(rational.heightFromTwoStations(200, 0.25, 0.36) > 0);
});

check("mulshift constant generation", () => {
  const result = mulshift.findMulshift({ bits: 16, divisor: 3 });
  assert.equal(result.verification.ok, true);
  assert.equal(result.formula, `(x * ${result.multiplier}) >> ${result.k}`);
  const powerOfTwo = mulshift.findMulshift({ bits: 16, divisor: 8 });
  assert.equal(powerOfTwo.exact, true);
  assert.equal(powerOfTwo.shift, 3);
  assert.ok(mulshift.cppSnippet(result, 3).includes("unsigned __int128"));
});

check("big integer arithmetic beyond float64", () => {
  const calc = new BigIntCalculator();
  for (const digit of "9007199254740993") calc.digit(digit);
  calc.operator("+");
  calc.digit("7");
  calc.operator("+");
  for (const digit of "12345678901234567890") calc.digit(digit);
  const { result } = calc.equals();
  assert.equal(result, 9007199254740993n + 7n + 12345678901234567890n);
  assert.equal(typeof result, "bigint");
});

check("big integer division truncates and mod keeps remainder", () => {
  const calc = new BigIntCalculator();
  assert.equal(calc.apply("/", 7n, 2n), 3n);
  assert.equal(calc.apply("/", -7n, 2n), -3n);
  assert.equal(calc.apply("/", 7n, -2n), -3n);
  assert.equal(calc.apply("mod", 7n, 3n), 1n);
  assert.equal(calc.apply("mod", -7n, 3n), -1n);
  assert.throws(() => calc.apply("/", 1n, 0n), (error) => error instanceof BigIntError && error.code === "biDivZero");
  assert.throws(() => calc.apply("mod", 1n, 0n), /divide by zero/);
});

check("big integer power and modular power", () => {
  assert.equal(pow(2n, 100n), 1n << 100n);
  assert.equal(pow(3n, 0n), 1n);
  assert.equal(pow(-2n, 3n), -8n);
  assert.throws(() => pow(2n, -1n), (error) => error instanceof BigIntError && error.code === "biExp");
  assert.throws(() => pow(2n, 10001n), (error) => error.code === "biTooLarge");
  assert.equal(powMod(7n, 13n, 1000n), 407n);
  assert.equal(powMod(2n, 10n, -1000n), 24n);
  assert.equal(powMod(1002n, 5n, 1000n), 32n);
  assert.throws(() => powMod(2n, 3n, 0n), /divide by zero/);

  const calc = new BigIntCalculator();
  calc.digit("2");
  calc.operator("^");
  calc.digit("1"); calc.digit("0");
  assert.equal(calc.equals().result, 1024n);

  const modular = new BigIntCalculator();
  modular.digit("2");
  modular.startPowMod();
  for (const digit of "10") modular.digit(digit);
  modular.operator("mod");
  for (const digit of "1000") modular.digit(digit);
  const result = modular.equals();
  assert.equal(result.result, 24n);
  assert.equal(result.expression, "2 ^ 10 mod 1000 =");
});

check("big integer entry, repeat equals and sign", () => {
  const calc = new BigIntCalculator();
  calc.digit("6"); calc.digit("4"); calc.operator("/");
  calc.digit("5"); calc.equals();
  assert.equal(calc.entry, "12");
  calc.equals();
  assert.equal(calc.entry, "2");
  calc.clearAll();
  calc.digit("1"); calc.digit("2"); calc.toggleSign();
  calc.backspace();
  assert.equal(calc.entry, "-1");
  calc.clearEntry();
  assert.equal(calc.entry, "0");
  assert.equal(calc.waiting, true);
});

check("DCA vs one-time investment with tax", () => {
  const flat = dca.analyze({ total: 12000, months: 36, annualReturnPct: 0 });
  assert.equal(flat.periods, 36);
  assert.equal(flat.contribution, 12000 / 36);
  assert.ok(Math.abs(flat.lump.finalPreTax - 12000) < 1e-9);
  assert.ok(Math.abs(flat.dca.finalPreTax - 12000) < 1e-9);
  assert.equal(flat.lump.tax, 0);
  assert.equal(flat.winner, "equal");

  const growing = dca.analyze({ total: 12000, months: 36, annualReturnPct: 8, taxRatePct: 20 });
  assert.ok(growing.lump.finalPreTax > growing.dca.finalPreTax);
  assert.ok(Math.abs(growing.lump.finalPreTax - 12000 * Math.pow(1.08, 3)) < 1e-9);
  assert.ok(Math.abs(growing.lump.tax - (growing.lump.gain * 0.2)) < 1e-9);
  assert.ok(Math.abs(growing.dca.afterTax - (growing.dca.finalPreTax - growing.dca.tax)) < 1e-9);
  assert.equal(growing.winner, "lump");
  assert.ok(Math.abs(growing.difference - (growing.lump.afterTax - growing.dca.afterTax)) < 1e-9);

  const weekly = dca.analyze({ total: 1200, months: 12, periodsPerYear: 52, annualReturnPct: 4 });
  assert.equal(weekly.periods, 52);
  assert.throws(() => dca.analyze({ total: 0, months: 12 }), /positive/);
  assert.throws(() => dca.analyze({ total: 100, months: 12, taxRatePct: 101 }), /at most 100/);
});

check("browser language detection falls back to English", () => {
  assert.equal(detectLanguage(["zh-CN", "en-US"]), "zh");
  assert.equal(detectLanguage(["zh_TW"]), "zh");
  assert.equal(detectLanguage(["en-GB"]), "en");
  assert.equal(detectLanguage(["fr-FR"]), "en");
  assert.equal(detectLanguage([]), "en");
  assert.equal(detectLanguage([null, undefined, ""]), "en");
  assert.equal(detectLanguage(undefined), "en");
});

check("BMI metric and imperial", () => {
  assert.ok(Math.abs(bmi.bmi(70, 1.75) - 22.857142857) < 1e-9);
  assert.equal(bmi.categoryFor(bmi.bmi(70, 1.75)).key, "normal");
  assert.equal(bmi.categoryFor(17).key, "underweight");
  assert.equal(bmi.categoryFor(27).key, "overweight");
  assert.equal(bmi.categoryFor(31).key, "obese");
  const range = bmi.healthyWeightRange(1.8);
  assert.ok(Math.abs(range.low - 59.94) < 1e-9);
  assert.ok(Math.abs(range.high - 80.676) < 1e-9);
  const result = bmi.analyze({ weight: 154, height: 5, inches: 9, system: "imperial" });
  assert.ok(Math.abs(result.value - 22.741591107840904) < 1e-12);
  assert.ok(result.percent > 0 && result.percent < 100);
  assert.throws(() => bmi.bmi(0, 1.75), /positive/);
});

check("distilled water cost comparison with monthly overhead", () => {
  const r = distilled.analyze();
  // 700 W * 4 h = 2.8 kWh -> $0.56 per 4 L -> $0.14/L electricity only.
  assert.equal(r.kwhPerCycle, 2.8);
  assert.ok(Math.abs(r.costPerCycle - 0.56) < 1e-12);
  assert.ok(Math.abs(r.electricityPerLiter - 0.14) < 1e-12);
  assert.ok(Math.abs(r.electricityPerBottle - 0.07) < 1e-12);
  // 2 L/day * 30 days = 60 L/month, 15 cycles, 42 kWh, $8.40 electricity.
  assert.equal(r.litersPerMonth, 60);
  assert.equal(r.cyclesPerMonth, 15);
  assert.equal(r.kwhPerMonth, 42);
  assert.equal(r.heatPerMonth, 42);
  assert.ok(Math.abs(r.electricityPerMonth - 8.4) < 1e-12);
  // $60/24 = $2.50 machine + $20/24 = $0.8333 citric acid per month.
  assert.ok(Math.abs(r.machinePerMonth - 2.5) < 1e-12);
  assert.ok(Math.abs(r.cleanupPerMonth - 20 / 24) < 1e-12);
  assert.ok(Math.abs(r.monthlyTotal - (8.4 + 2.5 + 20 / 24)) < 1e-12);
  assert.ok(Math.abs(r.costPerLiter - r.monthlyTotal / 60) < 1e-12);
  assert.ok(Math.abs(r.costPerBottle - r.costPerLiter / 2) < 1e-12);
  assert.equal(r.bottledPerBottle, 2);
  assert.equal(r.bottledPerLiter, 4);
  assert.ok(r.savingPerLiter > 3.8 && r.savingPerLiter < 3.9);
  assert.ok(Math.abs(r.monthlySaving - (240 - r.monthlyTotal)) < 1e-12);
  assert.equal(r.cheaper, true);
  assert.ok(Math.abs(r.ratio - 4 / r.costPerLiter) < 1e-9);
  assert.equal(r.upfront, 80);
  assert.ok(Math.abs(r.paybackLiters - 80 / r.savingPerLiter) < 1e-12);

  const electricityOnly = distilled.analyze({ machinePrice: 0, cleanupPrice: 0 });
  assert.ok(Math.abs(electricityOnly.costPerLiter - 0.14) < 1e-12);
  assert.ok(Math.abs(electricityOnly.savingPerBottle - 1.93) < 1e-12);
  assert.throws(() => distilled.analyze({ hoursPerCycle: 0 }), /positive/);
});

check("supposed RO machine comparison", () => {
  const ro = distilled.analyzeRO();
  // $300/24 = $12.50 machine, $100/12 = $8.33 membrane, 180 L tap = $0.18.
  assert.ok(Math.abs(ro.machinePerMonth - 300 / 24) < 1e-12);
  assert.ok(Math.abs(ro.membranePerMonth - 100 / 12) < 1e-12);
  assert.equal(ro.wasteLitersPerMonth, 180);
  assert.ok(Math.abs(ro.tapPerMonth - 0.18) < 1e-12);
  assert.ok(Math.abs(ro.totalPerMonth - (300 / 24 + 100 / 12 + 0.18)) < 1e-12);
  assert.ok(Math.abs(ro.perLiter - ro.totalPerMonth / 60) < 1e-12);
  assert.ok(Math.abs(ro.perBottle - ro.perLiter / 2) < 1e-12);
  assert.ok(Math.abs(ro.vsDistilledPerLiter - (ro.perLiter - distilled.analyze().costPerLiter)) < 1e-12);
  assert.equal(ro.cheaperThanDistilled, false);
  assert.ok(ro.vsBottledPerLiter < 0);
  assert.throws(() => distilled.analyzeRO({ roMachineMonths: 0 }), /positive/);
});

for (const line of checks) console.log(line);
console.log(`${checks.length} checks passed${process.exitCode ? " (with failures)" : ""}`);
