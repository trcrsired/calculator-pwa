// Arbitrary-precision integer calculator.  Only whole numbers are accepted;
// division truncates toward zero (BigInt semantics) and mod is the remainder.
// This is deliberately separate from the float64 engines and wasm bit engine.

export class BigIntError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "BigIntError";
    this.code = code;
  }
}

function divideByZero() {
  return new BigIntError("biDivZero", "Cannot divide by zero");
}

// Exponentiation by squaring.  Division-free and exact for any base.
export function pow(base, exponent) {
  if (exponent < 0n) throw new BigIntError("biExp", "Exponent must be a non-negative integer");
  if (exponent > 10000n) throw new BigIntError("biTooLarge", "Exponent is too large");
  let result = 1n;
  let current = base;
  let power = exponent;
  while (power > 0n) {
    if (power & 1n) result *= current;
    power >>= 1n;
    if (power > 0n) current *= current;
  }
  return result;
}

// Modular exponentiation: (base ^ exponent) mod modulus, never building the
// enormous intermediate power.  A negative modulus is normalised to positive.
export function powMod(base, exponent, modulus) {
  if (modulus === 0n) throw divideByZero();
  if (exponent < 0n) throw new BigIntError("biExp", "Exponent must be a non-negative integer");
  const m = modulus < 0n ? -modulus : modulus;
  let result = 1n % m;
  let current = ((base % m) + m) % m;
  let power = exponent;
  while (power > 0n) {
    if (power & 1n) result = (result * current) % m;
    power >>= 1n;
    if (power > 0n) current = (current * current) % m;
  }
  return result;
}

export class BigIntCalculator {
  constructor() {
    this.reset();
  }

  reset() {
    this.entry = "0";
    this.accumulator = 0n;
    this.pending = null;
    this.lastOp = null;
    this.lastOperand = 0n;
    this.waiting = true;
    this.justEvaluated = false;
    this.expression = "";
    this.powmodStage = null; // null | "exponent" | "modulus"
    this.powmodBase = 0n;
    this.powmodExponent = 0n;
  }

  value() {
    if (!/^-?\d+$/.test(this.entry)) {
      throw new BigIntError("biInvalid", "Only integers are allowed");
    }
    return BigInt(this.entry);
  }

  digit(value) {
    if (this.justEvaluated) this.reset();
    if (this.waiting || this.entry === "0") {
      this.entry = value;
      this.waiting = false;
    } else if (this.entry === "-0") {
      this.entry = "-" + value;
    } else {
      this.entry += value;
    }
  }

  toggleSign() {
    this.entry = this.entry.startsWith("-") ? this.entry.slice(1) : "-" + this.entry;
  }

  backspace() {
    if (this.waiting) return;
    if (this.entry.length <= 1 || (this.entry.length === 2 && this.entry.startsWith("-"))) {
      this.entry = "0";
      this.waiting = true;
    } else {
      this.entry = this.entry.slice(0, -1);
    }
  }

  clearEntry() {
    this.entry = "0";
    this.waiting = true;
  }

  clearAll() {
    this.reset();
  }

  apply(op, left, right) {
    switch (op) {
      case "+": return left + right;
      case "-": return left - right;
      case "*": return left * right;
      case "/":
        if (right === 0n) throw divideByZero();
        return left / right; // truncates toward zero, never a fraction
      case "mod":
        if (right === 0n) throw divideByZero();
        return left % right; // remainder has the sign of the dividend
      case "^": return pow(left, right);
      default:
        throw new BigIntError("biInvalid", "Unknown operator");
    }
  }

  // Three-step powmod: base [xʸ mod n] exponent [mod] modulus [=].
  startPowMod() {
    this.powmodBase = this.value();
    this.powmodStage = "exponent";
    this.pending = null;
    this.lastOp = null;
    this.expression = `${this.powmodBase} ^ (mod n)`;
    this.waiting = true;
    this.justEvaluated = false;
  }

  operator(op) {
    if (this.powmodStage === "exponent" && op === "mod") {
      this.powmodExponent = this.value();
      this.powmodStage = "modulus";
      this.expression = `${this.powmodBase} ^ ${this.powmodExponent} mod`;
      this.waiting = true;
      return;
    }
    this.powmodStage = null;
    if (this.pending && !this.waiting) {
      const value = this.value();
      this.accumulator = this.apply(this.pending, this.accumulator, value);
      this.expression = `${this.accumulator} ${op}`;
    } else {
      this.accumulator = this.value();
      this.expression = `${this.accumulator} ${op === "mod" ? "mod" : op}`;
    }
    this.pending = op;
    this.waiting = true;
    this.justEvaluated = false;
  }

  equals() {
    if (this.powmodStage === "modulus") {
      const modulus = this.value();
      const result = powMod(this.powmodBase, this.powmodExponent, modulus);
      const expression = `${this.powmodBase} ^ ${this.powmodExponent} mod ${modulus} =`;
      this.powmodStage = null;
      this.accumulator = result;
      this.lastOp = null;
      this.lastOperand = modulus;
      this.pending = null;
      this.waiting = true;
      this.justEvaluated = true;
      this.entry = result.toString();
      this.expression = expression;
      return { expression, result };
    }
    if (this.powmodStage === "exponent") {
      throw new BigIntError("biPowModIncomplete", "Enter the exponent, then mod, then the modulus");
    }
    const value = this.value();
    let result;
    let expression;
    if (this.pending) {
      result = this.apply(this.pending, this.accumulator, value);
      expression = `${this.accumulator} ${this.pending} ${value} =`;
    } else if (this.lastOp) {
      result = this.apply(this.lastOp, value, this.lastOperand);
      expression = `${value} ${this.lastOp} ${this.lastOperand} =`;
    } else {
      result = value;
      expression = `${value} =`;
    }
    this.accumulator = result;
    this.lastOp = this.pending || this.lastOp;
    this.lastOperand = value;
    this.pending = null;
    this.waiting = true;
    this.justEvaluated = true;
    this.entry = result.toString();
    this.expression = expression;
    return { expression, result };
  }
}
