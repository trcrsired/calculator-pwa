// Division-free constant generator for the multiply-high/shift technique
// used by Ryu, Dragonbox and libdivide-style fast division.
//
// For a divisor d and an n-bit numerator x, find a 64-bit multiplier M and a
// total shift k such that, for every x in [0, 2^n):
//
//     floor(x * M / 2^k) === floor(x / d)
//
// Here k = n + s and M = ceil(2^k / d).  Exact integer arithmetic is done
// with BigInt; this is a constant-generation tool, not calculator arithmetic.

function ceilDiv(numerator, denominator) {
  return (numerator + denominator - 1n) / denominator;
}

function verify(multiplier, shift, divisor, bits, samples = 4096) {
  const limit = 1n << BigInt(bits);
  const count = limit < BigInt(samples) ? Number(limit) : samples;
  let worst = 0n;
  let firstFailure = null;
  for (let i = 0; i < count; ++i) {
    const x = i === 0 ? 0n : (limit * BigInt(i)) / BigInt(count - 1);
    const expected = x / divisor;
    const actual = (x * multiplier) >> BigInt(shift);
    const error = actual > expected ? actual - expected : expected - actual;
    if (error > worst) worst = error;
    if (error !== 0n && firstFailure === null) {
      firstFailure = { x: x.toString(), expected: expected.toString(), actual: actual.toString() };
    }
  }
  // The endpoints are where multiply-high approximations most often break.
  for (const x of [limit - 1n, limit / 2n, divisor, divisor - 1n]) {
    if (x < 0n || x >= limit) continue;
    const expected = x / divisor;
    const actual = (x * multiplier) >> BigInt(shift);
    const error = actual > expected ? actual - expected : expected - actual;
    if (error > worst) worst = error;
    if (error !== 0n && firstFailure === null) {
      firstFailure = { x: x.toString(), expected: expected.toString(), actual: actual.toString() };
    }
  }
  return { ok: firstFailure === null, worst: worst.toString(), firstFailure, checked: count };
}

export function findMulshift({ bits, divisor, extraShift = null, maxShift = 64, maxMultiplierBits = 64 }) {
  const n = Number(bits);
  const d = BigInt(divisor);
  if (!Number.isInteger(n) || n < 1 || n > 48) throw new Error("bits must be 1..48");
  if (d <= 0n) throw new Error("divisor must be positive");

  // Powers of two are exact with a single shift.
  if ((d & (d - 1n)) === 0n) {
    let shift = 0;
    let value = d;
    while (value > 1n) { value >>= 1n; ++shift; }
    return {
      exact: true, powerOfTwo: true, multiplier: 1n, shift,
      k: shift, formula: `x >> ${shift}`,
      verification: verify(1n, shift, d, n),
    };
  }

  const maxM = (1n << BigInt(maxMultiplierBits)) - 1n;
  const shifts = extraShift === null || extraShift === ""
    ? Array.from({ length: maxShift + 1 }, (_, index) => index)
    : [Number(extraShift)];
  const failures = [];
  for (const s of shifts) {
    if (!Number.isInteger(s) || s < 0 || s > maxShift) continue;
    const k = n + s;
    const m = ceilDiv(1n << BigInt(k), d);
    if (m > maxM) {
      failures.push(`s=${s}: multiplier needs more than ${maxMultiplierBits} bits`);
      continue;
    }
    const result = verify(m, k, d, n);
    if (result.ok) {
      return {
        exact: false, powerOfTwo: false, multiplier: m, shift: k,
        k, s, formula: `(x * ${m}) >> ${k}`,
        verification: result, failures,
      };
    }
    failures.push(`s=${s}: mismatch at x=${result.firstFailure.x}`);
  }
  throw new Error(failures.join("; ") || "no suitable multiplier found");
}

export function sampleTable(multiplier, shift, divisor, bits, count = 12) {
  const rows = [];
  const limit = 1n << BigInt(bits);
  const d = BigInt(divisor);
  const step = limit > BigInt(count) ? limit / BigInt(count) : 1n;
  for (let i = 0; i < count; ++i) {
    const x = BigInt(i) * step;
    if (x >= limit) break;
    rows.push({
      x: x.toString(),
      expected: (x / d).toString(),
      actual: ((x * multiplier) >> BigInt(shift)).toString(),
    });
  }
  return rows;
}

export function cppSnippet(result, divisor) {
  if (result.powerOfTwo) {
    return `// exact: divide by ${divisor}\nuint64_t div_by_${divisor}(uint64_t x) {\n  return x >> ${result.shift};\n}`;
  }
  return `// floor(x / ${divisor}); x is ${result.formula.includes(">>") ? "an n-bit" : "a"} integer\n` +
    `inline uint64_t mulshift(uint64_t x) {\n` +
    `  return (static_cast<unsigned __int128>(x) * ${result.multiplier}u) >> ${result.k};\n` +
    `}\n// M = ${result.multiplier} (0x${result.multiplier.toString(16).toUpperCase()}), k = ${result.k}`;
}
