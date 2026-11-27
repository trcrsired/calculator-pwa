// float64 arithmetic for the Standard and Scientific calculators.
//
// Numbers are read and printed by the wasm engine's fast_io.floating bridge;
// the operations themselves are ordinary JS doubles (no big integers).  The
// Programmer mode uses the C++ engine directly.

export class MathError extends Error {
  constructor(message) {
    super(message);
    this.name = "MathError";
  }
}

const DEG = Math.PI / 180;
const GRAD = Math.PI / 200;

const FUNCTIONS = new Set([
  "sin", "cos", "tan", "asin", "acos", "atan", "sinh", "cosh", "tanh",
  "asinh", "acosh", "atanh", "log", "ln", "log2", "log10", "exp", "sqrt",
  "cbrt", "abs", "floor", "ceil", "round", "trunc", "sign", "fact", "frac",
  "deg", "rad", "sec", "csc", "cot", "sech", "csch", "coth",
  "invSec", "invCsc", "invCot", "invSech", "invCsch", "invCoth",
  "dms", "degrees", "rand", "cube", "cubeRoot", "logY", "twoPowerX",
]);

function isDigit(ch) {
  return ch >= "0" && ch <= "9";
}

export class MathEngine {
  constructor(engine) {
    this.engine = engine;
    this.answer = 0;
    this.settings = {
      decimalPlaces: -1, // -1 = shortest round-trip
      digitGrouping: false,
      groupSeparator: ",",
      decimalSeparator: ".",
      angleMode: "deg",
    };
    this.angleMode = "deg";
  }

  // ---- locale helpers -------------------------------------------------

  normalize(text) {
    let out = String(text).replace(/\u2212/g, "-").replace(/\u00d7/g, "*").replace(/\u00f7/g, "/");
    out = out.replace(/,/g, "").replace(/\u00a0|\u202f|'/g, "");
    if (this.settings.decimalSeparator !== ".") {
      out = out.replace(new RegExp(`\\${this.settings.decimalSeparator}`, "g"), ".");
    }
    return out;
  }

  parseNumber(text) {
    const normalized = this.normalize(text);
    const wasmReady = this.engine.ready && this.engine.exports &&
      typeof this.engine.exports.pwa_calc_float_parse === "function";
    if (!wasmReady) {
      // Keep the calculator usable while the wasm module is loading (or if
      // a host blocks it) — the fallback is ordinary float64 parsing.
      const value = Number(normalized);
      if (!Number.isFinite(value) && normalized.trim() !== "") {
        throw new MathError("invalid number");
      }
      return value;
    }
    try {
      return this.engine.parseNumber(normalized);
    } catch (error) {
      throw new MathError(error.message || "invalid number");
    }
  }

  groupInteger(integerPart) {
    const text = String(integerPart ?? "");
    if (!this.settings.digitGrouping) return text;
    const sign = text.startsWith("-") ? "-" : "";
    const digits = sign ? text.slice(1) : text;
    return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, this.settings.groupSeparator);
  }

  // Group a partially typed entry, preserving a trailing decimal point.
  groupEntry(entry) {
    const text = String(entry ?? "0");
    if (!this.settings.digitGrouping) return text;
    const sign = text.startsWith("-") ? "-" : "";
    const body = sign ? text.slice(1) : text;
    const [whole, fraction] = body.split(".");
    const grouped = this.groupInteger(whole);
    return sign + grouped + (fraction === undefined ? "" : "." + fraction);
  }

  format(value, { forceFixed = false } = {}) {
    if (!Number.isFinite(value)) {
      throw new MathError(value < 0 || Number.isNaN(value) ? "Invalid input" : "Cannot divide by zero");
    }
    if (Object.is(value, -0)) value = 0;
    const precision = forceFixed ? 2 : this.settings.decimalPlaces;
    let text;
    const wasmReady = this.engine.ready && this.engine.exports &&
      typeof this.engine.exports.pwa_calc_float_format === "function";
    if (!wasmReady) {
      // JS shortest round-trip fallback, with the same fixed-precision knob.
      text = precision >= 0 ? value.toFixed(precision) : String(Number(value.toPrecision(15)));
    } else {
      try {
        text = precision >= 0
          ? this.engine.formatNumber(value, "fixed", precision)
          : this.engine.formatNumber(value, "auto");
      } catch (error) {
        throw new MathError(error.message || "formatting failed");
      }
    }
    // Exponential notation is already compact; leave the mantissa alone.
    if (/[eE][+-]?\d+$/.test(text)) {
      return text.replace(".", this.settings.decimalSeparator);
    }
    let [whole, fraction] = text.split(".");
    whole = this.groupInteger(whole);
    if (fraction === undefined) return whole;
    return whole + this.settings.decimalSeparator + fraction;
  }

  // ---- tokenizer ------------------------------------------------------

  tokenize(source) {
    const text = this.normalize(source);
    const tokens = [];
    let i = 0;
    while (i < text.length) {
      const ch = text[i];
      if (/\s/.test(ch)) {
        ++i;
        continue;
      }
      if (isDigit(ch) || ch === ".") {
        let number = "";
        let seenDot = false;
        while (i < text.length) {
          const c = text[i];
          if (isDigit(c)) {
            number += c;
            ++i;
          } else if (c === "." && !seenDot) {
            seenDot = true;
            number += c;
            ++i;
          } else {
            break;
          }
        }
        // Scientific exponent: 1e5, 2.5E-3.
        if (i < text.length && (text[i] === "e" || text[i] === "E")) {
          let j = i + 1;
          if (j < text.length && (text[j] === "+" || text[j] === "-")) ++j;
          if (j < text.length && isDigit(text[j])) {
            number += text[i];
            i = j;
            while (i < text.length && isDigit(text[i])) number += text[i++];
          }
        }
        tokens.push({ type: "number", value: number });
        continue;
      }
      if (ch === "\u03c0" || ch === "p" && text.slice(i, i + 2).toLowerCase() === "pi") {
        if (ch === "p") i += 2;
        else ++i;
        tokens.push({ type: "const", name: "pi" });
        continue;
      }
      if (/[a-zA-Z]/.test(ch)) {
        let ident = "";
        while (i < text.length && /[a-zA-Z]/.test(text[i])) ident += text[i++];
        const lower = ident.toLowerCase();
        if (lower === "e") tokens.push({ type: "const", name: "e" });
        else if (lower === "ans") tokens.push({ type: "const", name: "ans" });
        else if (lower === "mod") tokens.push({ type: "op", value: "mod" });
        else if (FUNCTIONS.has(lower)) tokens.push({ type: "func", name: lower });
        else throw new MathError(`Unknown function: ${ident}`);
        continue;
      }
      if ("+-*/^!%(),".includes(ch)) {
        tokens.push({ type: ch === "(" || ch === ")" ? "paren" : "op", value: ch });
        ++i;
        continue;
      }
      throw new MathError(`Invalid character: ${ch}`);
    }
    return tokens;
  }

  // ---- recursive-descent parser --------------------------------------

  evaluate(source, angleMode = this.angleMode) {
    const self = this;
    const tokens = this.tokenize(source);
    if (!tokens.length) throw new MathError("Invalid input");
    let pos = 0;
    const peek = () => tokens[pos];
    const take = () => tokens[pos++];

    const toAngle = (x) => (angleMode === "rad" ? x : angleMode === "grad" ? x * GRAD : x * DEG);
    const fromAngle = (x) => (angleMode === "rad" ? x : angleMode === "grad" ? x / GRAD : x / DEG);

    const applyFunction = (name, x) => {
      switch (name) {
        case "sin": return Math.sin(toAngle(x));
        case "cos": return Math.cos(toAngle(x));
        case "tan": return Math.tan(toAngle(x));
        case "asin": return fromAngle(Math.asin(x));
        case "acos": return fromAngle(Math.acos(x));
        case "atan": return fromAngle(Math.atan(x));
        case "sec": return 1 / Math.cos(toAngle(x));
        case "csc": return 1 / Math.sin(toAngle(x));
        case "cot": return 1 / Math.tan(toAngle(x));
        case "invSec": return fromAngle(Math.acos(1 / x));
        case "invCsc": return fromAngle(Math.asin(1 / x));
        case "invCot": return fromAngle(Math.atan(1 / x));
        case "sinh": return Math.sinh(x);
        case "cosh": return Math.cosh(x);
        case "tanh": return Math.tanh(x);
        case "asinh": return Math.asinh(x);
        case "acosh": return Math.acosh(x);
        case "atanh": return Math.atanh(x);
        case "sech": return 1 / Math.cosh(x);
        case "csch": return 1 / Math.sinh(x);
        case "coth": return 1 / Math.tanh(x);
        case "invSech": return Math.acosh(1 / x);
        case "invCsch": return Math.asinh(1 / x);
        case "invCoth": return Math.atanh(1 / x);
        case "log": case "log10": return Math.log10(x);
        case "log2": return Math.log2(x);
        case "ln": return Math.log(x);
        case "exp": return Math.exp(x);
        case "sqrt": return Math.sqrt(x);
        case "cbrt": return Math.cbrt(x);
        case "abs": return Math.abs(x);
        case "floor": return Math.floor(x);
        case "ceil": return Math.ceil(x);
        case "round": return Math.round(x);
        case "trunc": return Math.trunc(x);
        case "sign": return Math.sign(x);
        case "frac": return x - Math.trunc(x);
        case "deg": return x / DEG;
        case "rad": return x * DEG;
        case "fact": return factorial(x);
        case "cube": return x * x * x;
        case "cubeRoot": return Math.cbrt(x);
        case "twoPowerX": return Math.pow(2, x);
        case "rand": return Math.random();
        case "dms": return x; // display helper for decimal degrees
        case "degrees": {
          const sign = x < 0 ? -1 : 1;
          const absolute = Math.abs(x);
          const d = Math.floor(absolute);
          const minutes = Math.floor((absolute - d) * 100);
          const seconds = ((absolute - d) * 100 - minutes) * 100;
          return sign * (d + minutes / 60 + seconds / 3600);
        }
        default: throw new MathError(`Unknown function: ${name}`);
      }
    };

    function factorial(x) {
      if (!Number.isInteger(x) || x < 0) throw new MathError("Invalid input for factorial");
      if (x > 170) throw new MathError("Result too large");
      let result = 1;
      for (let n = 2; n <= x; ++n) result *= n;
      return result;
    }

    function parsePostfix() {
      let node = parsePrimary();
      for (;;) {
        const token = peek();
        if (!token || token.type !== "op") break;
        if (token.value === "!") {
          take();
          node = { value: factorial(node.value), percent: false };
        } else if (token.value === "%") {
          take();
          node = { value: node.value / 100, percent: true };
        } else break;
      }
      return node;
    }

    function parsePrimary() {
      const token = take();
      if (!token) throw new MathError("Incomplete expression");
      if (token.type === "number") return { value: self.parseNumber(token.value), percent: false };
      if (token.type === "const") {
        if (token.name === "pi") return { value: Math.PI, percent: false };
        if (token.name === "e") return { value: Math.E, percent: false };
        return { value: this.answer, percent: false };
      }
      if (token.type === "func") {
        if (token.name === "logY") {
          if (!peek() || peek().value !== "(") throw new MathError("log_y needs two arguments");
          take();
          const base = parseAddSub();
          if (!peek() || peek().value !== ",") throw new MathError("log_y needs two arguments");
          take();
          const value = parseAddSub();
          if (!peek() || peek().value !== ")") throw new MathError("Missing closing parenthesis");
          take();
          return { value: Math.log(value.value) / Math.log(base.value), percent: false };
        }
        let argument;
        if (peek() && peek().type === "paren" && peek().value === "(") {
          take();
          argument = parseAddSub();
          if (!peek() || peek().value !== ")") throw new MathError("Missing closing parenthesis");
          take();
        } else {
          argument = parsePostfix();
        }
        return { value: applyFunction(token.name, argument.value), percent: false };
      }
      if (token.type === "paren" && token.value === "(") {
        const result = parseAddSub();
        if (!peek() || peek().value !== ")") throw new MathError("Missing closing parenthesis");
        take();
        return result;
      }
      if (token.type === "op" && (token.value === "-" || token.value === "+")) {
        const operand = parseUnary();
        return { value: token.value === "-" ? -operand.value : operand.value, percent: operand.percent };
      }
      throw new MathError("Invalid expression");
    }

    function parsePower() {
      let left = parsePostfix();
      const token = peek();
      if (token && token.type === "op" && token.value === "^") {
        take();
        const right = parseUnary();
        left = { value: Math.pow(left.value, right.value), percent: false };
      }
      return left;
    }

    function parseUnary() {
      const token = peek();
      if (token && token.type === "op" && token.value === "-") {
        take();
        const operand = parseUnary();
        return { value: -operand.value, percent: operand.percent };
      }
      if (token && token.type === "op" && token.value === "+") {
        take();
        return parseUnary();
      }
      return parsePower();
    }

    function parseMulDiv() {
      let left = parseUnary();
      for (;;) {
        const token = peek();
        // Implicit multiplication: 2(3+4) and 2π, like Windows Calculator.
        if (token && (token.type === "const" || (token.type === "paren" && token.value === "("))) {
          const right = parsePrimary();
          left = { value: left.value * right.value, percent: false };
          continue;
        }
        if (!token || token.type !== "op" || !["*", "/", "mod"].includes(token.value)) break;
        take();
        const right = parseUnary();
        let value;
        if (token.value === "*") value = left.value * right.value;
        else if (token.value === "/") {
          if (right.value === 0) throw new MathError("Cannot divide by zero");
          value = left.value / right.value;
        } else {
          if (right.value === 0) throw new MathError("Cannot divide by zero");
          value = left.value % right.value;
        }
        left = { value, percent: false };
      }
      return left;
    }

    function parseAddSub() {
      let left = parseMulDiv();
      for (;;) {
        const token = peek();
        if (!token || token.type !== "op" || (token.value !== "+" && token.value !== "-")) break;
        take();
        const right = parseMulDiv();
        const amount = right.percent ? left.value * right.value : right.value;
        left = { value: token.value === "+" ? left.value + amount : left.value - amount, percent: false };
      }
      return left;
    }

    const result = parseAddSub();
    if (pos !== tokens.length) throw new MathError("Invalid expression");
    if (!Number.isFinite(result.value)) throw new MathError("Result is not a number");
    this.answer = result.value;
    return result.value;
  }

  // Map a scientific button to a function name given the 2nd / hyp toggles.
  functionForButton(name, { inverse = false, hyperbolic = false } = {}) {
    if (hyperbolic) {
      if (inverse) {
        return {
          sin: "invSech", cos: "invCsch", tan: "invCoth",
          sec: "invSech", csc: "invCsch", cot: "invCoth",
        }[name] || { asinh: "asinh", acosh: "acosh", atanh: "atanh" }[name] || name;
      }
      return {
        sin: "sinh", cos: "cosh", tan: "tanh",
        sec: "sech", csc: "csch", cot: "coth",
      }[name] || name;
    }
    if (inverse) {
      return {
        sin: "asin", cos: "acos", tan: "atan",
        sec: "invSec", csc: "invCsc", cot: "invCot",
        log: "logY", ln: "twoPowerX", sqrt: "cubeRoot", x2: "cube",
        pow: "logY", ten: "twoPowerX", DMS: "degrees",
      }[name] || name;
    }
    return name;
  }
}

// Standard mode: immediate execution, like Windows Calculator's Standard.
export class StandardCalculator {
  constructor(math) {
    this.math = math;
    this.memory = [];
    this.reset();
  }

  reset() {
    this.entry = "0";
    this.accumulator = 0;
    this.pending = null;
    this.lastOp = null;
    this.lastOperand = 0;
    this.waiting = true;
    this.justEvaluated = false;
    this.error = "";
    this.expression = "";
  }

  get display() {
    return this.error ? this.error : this.math.groupEntry(this.entry);
  }

  value() {
    return this.math.parseNumber(this.entry);
  }

  show(value) {
    this.entry = this.math.format(value, { raw: true });
  }

  digit(digit) {
    this.error = "";
    if (this.justEvaluated) {
      this.reset();
    }
    if (this.waiting || this.entry === "0") {
      this.entry = digit;
      this.waiting = false;
    } else if (this.entry === "-0") {
      this.entry = "-" + digit;
    } else {
      this.entry += digit;
    }
  }

  decimal() {
    this.error = "";
    if (this.justEvaluated) this.reset();
    if (this.waiting) {
      this.entry = "0.";
      this.waiting = false;
    } else if (!this.entry.includes(".")) {
      this.entry += ".";
    }
  }

  toggleSign() {
    if (this.error) return;
    this.entry = String(this.entry ?? "0");
    if (this.entry.startsWith("-")) this.entry = this.entry.slice(1);
    else this.entry = "-" + this.entry;
  }

  backspace() {
    this.error = "";
    this.entry = String(this.entry ?? "0");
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
    this.error = "";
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
        if (right === 0) throw new MathError("Cannot divide by zero");
        return left / right;
      case "mod":
        if (right === 0) throw new MathError("Cannot divide by zero");
        return left % right;
      case "^": return Math.pow(left, right);
      default: return right;
    }
  }

  operator(op) {
    if (this.error) return;
    try {
      const value = this.value();
      if (this.pending && !this.waiting) {
        const result = this.apply(this.pending, this.accumulator, value);
        this.accumulator = result;
        this.expression = `${this.math.format(this.accumulator)} ${op}`;
        this.show(result);
      } else {
        this.accumulator = value;
        this.expression = `${this.math.format(value)} ${op}`;
      }
      this.pending = op;
      this.waiting = true;
      this.justEvaluated = false;
    } catch (error) {
      this.error = error.message;
    }
  }

  equals() {
    if (this.error) return null;
    try {
      const value = this.value();
      let result;
      let expression;
      if (this.pending) {
        result = this.apply(this.pending, this.accumulator, value);
        expression = `${this.math.format(this.accumulator)} ${this.pending} ${this.math.format(value)} =`;
      } else if (this.lastOp) {
        result = this.apply(this.lastOp, value, this.lastOperand);
        expression = `${this.math.format(value)} ${this.lastOp} ${this.math.format(this.lastOperand)} =`;
      } else {
        result = value;
        expression = `${this.math.format(value)} =`;
      }
      this.accumulator = result;
      this.lastOp = this.pending || this.lastOp;
      this.lastOperand = value;
      this.pending = null;
      this.waiting = true;
      this.justEvaluated = true;
      this.show(result);
      this.expression = expression;
      this.math.answer = result;
      return { expression, result };
    } catch (error) {
      this.error = error.message;
      return null;
    }
  }

  percent() {
    if (this.error) return;
    try {
      const value = this.value() / 100;
      const result = this.pending && (this.pending === "+" || this.pending === "-")
        ? this.accumulator * value
        : value;
      this.show(result);
      this.waiting = false;
    } catch (error) {
      this.error = error.message;
    }
  }

  unary(kind) {
    if (this.error) return;
    try {
      const value = this.value();
      let result;
      if (kind === "sqrt") result = Math.sqrt(value);
      else if (kind === "square") result = value * value;
      else if (kind === "cube") result = value * value * value;
      else if (kind === "reciprocal") {
        if (value === 0) throw new MathError("Cannot divide by zero");
        result = 1 / value;
      } else if (kind === "fact") {
        if (!Number.isInteger(value) || value < 0) throw new MathError("Invalid input");
        if (value > 170) throw new MathError("Result too large");
        result = 1;
        for (let n = 2; n <= value; ++n) result *= n;
      } else if (kind === "ceil") result = Math.ceil(value);
      else if (kind === "floor") result = Math.floor(value);
      else if (kind === "round") result = Math.round(value);
      else throw new MathError("Invalid operation");
      if (!Number.isFinite(result)) throw new MathError("Result is not a number");
      this.show(result);
      this.waiting = true;
    } catch (error) {
      this.error = error.message;
    }
  }

  // ---- memory ---------------------------------------------------------

  memoryClear() {
    this.memory = [];
  }

  memoryStore() {
    if (this.error) return;
    this.memory.unshift(this.value());
  }

  memoryRecall() {
    if (!this.memory.length) return;
    this.show(this.memory[0]);
    this.waiting = true;
  }

  memoryAdd() {
    if (this.error) return;
    const value = this.value();
    if (this.memory.length) this.memory[0] += value;
    else this.memory.unshift(value);
  }

  memorySubtract() {
    if (this.error) return;
    const value = this.value();
    if (this.memory.length) this.memory[0] -= value;
    else this.memory.unshift(-value);
  }
}
