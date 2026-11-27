// WebAssembly bridge for the calculator engine.
//
// Mirrors pwa-code's wasm.js: UTF-8 text is copied into the module with
// pwa_calc_alloc(), exports write results into the shared out buffer, and the
// pwa_calc_error_* channel is turned into a thrown Error.  Nothing in the
// engine reports failure with a Boolean return value.

export class EngineError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "EngineError";
    this.code = code;
  }
}

export const BITS = { BYTE: 8, WORD: 16, DWORD: 32, QWORD: 64 };

// Keep these in sync with the switch cases in cpp/wasm/engine.cpp.
export const UNARY = {
  NOT: 0,
  NEG: 1,
  BSWAP: 2,
  BIT_CEIL: 3,
  BIT_FLOOR: 4,
  BIT_WIDTH: 5,
  HAS_SINGLE_BIT: 6,
  POPCOUNT: 7,
  COUNT_L_ZERO: 8,
  COUNT_L_ONE: 9,
  COUNT_R_ZERO: 10,
  COUNT_R_ONE: 11,
};

export const BINARY = {
  ADD: 0,
  SUB: 1,
  MUL: 2,
  DIV: 3,
  MOD: 4,
  AND: 5,
  OR: 6,
  XOR: 7,
  NAND: 8,
  NOR: 9,
  MIN: 10,
  MAX: 11,
};

export const SHIFT = {
  SHL: 0,
  SHR: 1,
  SAR: 2,
  ROTL: 3,
  ROTR: 4,
};

export class Engine {
  constructor() {
    this.exports = null;
  }

  async init(url = "calculator.wasm") {
    const response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) throw new Error(`Could not fetch ${url}: ${response.status}`);
    let instance;
    if (WebAssembly.instantiateStreaming) {
      try {
        instance = (await WebAssembly.instantiateStreaming(response, {})).instance;
      } catch {
        const bytes = await fetch(url, { cache: "no-cache" }).then((r) => r.arrayBuffer());
        instance = (await WebAssembly.instantiate(bytes, {})).instance;
      }
    } else {
      instance = (await WebAssembly.instantiate(await response.arrayBuffer(), {})).instance;
    }
    this.exports = instance.exports;
    if (this.exports.__wasm_call_ctors) this.exports.__wasm_call_ctors();
    return this.exports.pwa_calc_version();
  }

  get ready() {
    return this.exports !== null;
  }

  _put(text) {
    const bytes = typeof text === "string" ? new TextEncoder().encode(text) : text;
    const ptr = this.exports.pwa_calc_alloc(bytes.length + 1);
    if (!ptr) throw new Error("wasm allocation failed");
    new Uint8Array(this.exports.memory.buffer, ptr, bytes.length).set(bytes);
    return { ptr, len: bytes.length };
  }

  _free(ptr) {
    this.exports.pwa_calc_free(ptr);
  }

  _text(ptr, len) {
    if (!len) return "";
    return new TextDecoder().decode(new Uint8Array(this.exports.memory.buffer, ptr, len));
  }

  _out() {
    const e = this.exports;
    return this._text(e.pwa_calc_out_ptr(), e.pwa_calc_out_len());
  }

  _check() {
    const e = this.exports;
    if (!e.pwa_calc_error_pending()) return;
    const message = this._text(e.pwa_calc_error_ptr(), e.pwa_calc_error_len());
    const code = e.pwa_calc_error_code();
    e.pwa_calc_error_clear();
    throw new EngineError(message || "engine failure", code);
  }

  // ---- floating point (fast_io.floating) -----------------------------

  // Parse a string into an IEEE-754 double using fast_io's shortest-roundtrip
  // scanner.  The caller strips locale grouping/separators first.
  parseNumber(text) {
    const input = this._put(String(text));
    try {
      const value = this.exports.pwa_calc_float_parse(input.ptr, input.len);
      this._check();
      if (!Number.isFinite(value)) throw new EngineError("invalid number", 1);
      return value;
    } finally {
      this._free(input.ptr);
    }
  }

  // mode: "auto" (shortest that stays readable) / "general" / "fixed" /
  // "scientific" / "decimal".  precision applies to fixed/scientific.
  formatNumber(value, mode = "auto", precision = 12) {
    const modes = { auto: 3, decimal: 3, general: 0, fixed: 1, scientific: 2 };
    const code = modes[mode] ?? 3;
    this.exports.pwa_calc_float_format(value, code, precision >>> 0);
    this._check();
    return this._out();
  }

  // ---- programmer register operations --------------------------------

  convert(text, fromRadix, toRadix, bits, signed = false) {
    const input = this._put(String(text));
    try {
      this.exports.pwa_calc_convert(input.ptr, input.len, fromRadix, toRadix, bits, signed ? 1 : 0);
      this._check();
      return this._out();
    } finally {
      this._free(input.ptr);
    }
  }

  unary(op, text, inRadix, outRadix, bits, signed = false) {
    const input = this._put(String(text));
    try {
      this.exports.pwa_calc_unary(op, input.ptr, input.len, inRadix, outRadix, bits, signed ? 1 : 0);
      this._check();
      return this._out();
    } finally {
      this._free(input.ptr);
    }
  }

  binary(op, a, b, radix, bits, signed = false) {
    const left = this._put(String(a));
    const right = this._put(String(b));
    try {
      this.exports.pwa_calc_binary(op, left.ptr, left.len, right.ptr, right.len, radix, bits, signed ? 1 : 0);
      this._check();
      return this._out();
    } finally {
      this._free(left.ptr);
      this._free(right.ptr);
    }
  }

  shift(op, text, count, radix, bits, signed = false) {
    const input = this._put(String(text));
    try {
      this.exports.pwa_calc_shift(op, input.ptr, input.len, count >>> 0, radix, bits, signed ? 1 : 0);
      this._check();
      return this._out();
    } finally {
      this._free(input.ptr);
    }
  }

  bitFlip(text, index, radix, bits, signed = false) {
    const input = this._put(String(text));
    try {
      this.exports.pwa_calc_bit_flip(input.ptr, input.len, index >>> 0, radix, bits, signed ? 1 : 0);
      this._check();
      return this._out();
    } finally {
      this._free(input.ptr);
    }
  }

  // Rotate through carry, returning { text, carry } (op: 0 ROLC, 1 RORC).
  rotateCarry(op, text, count, radix, bits, signed = false, carryIn = 0) {
    const input = this._put(String(text));
    const carryPtr = this.exports.pwa_calc_alloc(4);
    try {
      if (!carryPtr) throw new Error("wasm allocation failed");
      this.exports.pwa_calc_rotate_carry(
        input.ptr, input.len, op >>> 0, count >>> 0, radix, bits, signed ? 1 : 0,
        carryIn ? 1 : 0, carryPtr,
      );
      this._check();
      const carry = new Uint32Array(this.exports.memory.buffer, carryPtr, 1)[0];
      return { text: this._out(), carry };
    } finally {
      this._free(input.ptr);
      this._free(carryPtr);
    }
  }

  // Two 32-bit halves (both safe JS integers) avoid float64 precision loss
  // and avoid BigInt entirely.
  parts(text, radix, bits) {
    const input = this._put(String(text));
    const pair = this.exports.pwa_calc_alloc(8);
    try {
      if (!pair) throw new Error("wasm allocation failed");
      this.exports.pwa_calc_parts(input.ptr, input.len, radix, bits, pair, pair + 4);
      this._check();
      const words = new Uint32Array(this.exports.memory.buffer, pair, 2);
      return { lo: words[0], hi: words[1] };
    } finally {
      this._free(input.ptr);
      this._free(pair);
    }
  }
}
