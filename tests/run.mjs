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

for (const line of checks) console.log(line);
console.log(`${checks.length} checks passed${process.exitCode ? " (with failures)" : ""}`);
