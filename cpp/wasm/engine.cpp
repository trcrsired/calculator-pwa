// Calculator PWA engine: C++26 <bit> operations for the programmer mode and
// fast_io.floating-based float parsing/printing for the decimal modes.
//
// JS copies UTF-8 text into wasm memory with pwa_calc_alloc(), calls an export,
// and reads the result from the shared pwa_calc_out_* buffer (the same alloc /
// out / error shape as pwa-code).  No failure crosses the C ABI: errors are
// recorded in the pwa_calc_error_* channel.  The fast_io floating conversion
// functions live in the separately compiled fast_io.floating module object,
// which build/build-wasm.sh links into this wasm module.
#include <fast_io.h>
#include <fast_io_dsal/string.h>
#include <fast_io_dsal/string_view.h>

#include <bit>
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <limits>
#include <string_view>

namespace
{
constexpr ::std::uint_least32_t out_capacity{512};
char out_buffer[out_capacity];
::std::uint_least32_t out_length{};

constexpr ::std::uint_least32_t err_capacity{128};
char err_buffer[err_capacity];
::std::uint_least32_t err_length{};
::std::uint_least32_t err_code{};
bool err_pending{};

void clear_error() noexcept
{
	err_pending = false;
	err_code = 0;
	err_length = 0;
}

void fail(::std::uint_least32_t code, char const* message) noexcept
{
	err_pending = true;
	err_code = code;
	::std::uint_least32_t n{};
	while (message[n] != '\0' && n < err_capacity - 1)
	{
		err_buffer[n] = message[n];
		++n;
	}
	err_length = n;
	out_length = 0;
}

void set_out(char const* text, ::std::uint_least32_t n) noexcept
{
	if (n >= out_capacity)
	{
		fail(5, "result too large");
		return;
	}
	for (::std::uint_least32_t i{}; i != n; ++i)
	{
		out_buffer[i] = text[i];
	}
	out_buffer[n] = '\0';
	out_length = n;
}

::std::uint_least64_t width_mask(::std::uint_least32_t bits) noexcept
{
	if (bits == 8)
	{
		return 0xffu;
	}
	if (bits == 16)
	{
		return 0xffffu;
	}
	if (bits == 32)
	{
		return 0xffffffffu;
	}
	if (bits == 64)
	{
		return ~::std::uint_least64_t{};
	}
	return 0;
}

bool valid_width(::std::uint_least32_t bits) noexcept
{
	return bits == 8 || bits == 16 || bits == 32 || bits == 64;
}

// Accepts an optional sign, an optional radix prefix and digits valid for the
// selected radix.  Overflow wraps, which is the correct behaviour when the
// user types more digits than the selected register width can hold.
bool parse_value(::std::uint_least8_t const* p, ::std::uint_least32_t n, ::std::uint_least32_t radix,
				 ::std::uint_least64_t& value) noexcept
{
	if (radix != 2 && radix != 8 && radix != 10 && radix != 16)
	{
		return false;
	}
	::std::uint_least32_t i{};
	bool negative{};
	if (n != 0 && (p[0] == '+' || p[0] == '-'))
	{
		negative = p[0] == '-';
		++i;
	}
	if (n - i >= 2 && p[i] == '0')
	{
		::std::uint_least8_t const marker = p[i + 1];
		if ((radix == 16 && (marker == 'x' || marker == 'X')) ||
			(radix == 2 && (marker == 'b' || marker == 'B')) ||
			(radix == 8 && (marker == 'o' || marker == 'O')))
		{
			i += 2;
		}
	}
	if (i == n)
	{
		return false;
	}
	::std::uint_least64_t result{};
	bool saw_digit{};
	for (; i != n; ++i)
	{
		::std::uint_least8_t c = p[i];
		::std::uint_least32_t digit;
		if (c >= '0' && c <= '9')
		{
			digit = static_cast<::std::uint_least32_t>(c - '0');
		}
		else if (c >= 'a' && c <= 'f')
		{
			digit = static_cast<::std::uint_least32_t>(c - 'a') + 10u;
		}
		else if (c >= 'A' && c <= 'F')
		{
			digit = static_cast<::std::uint_least32_t>(c - 'A') + 10u;
		}
		else
		{
			return false;
		}
		if (digit >= radix)
		{
			return false;
		}
		saw_digit = true;
		result = result * static_cast<::std::uint_least64_t>(radix) + static_cast<::std::uint_least64_t>(digit);
	}
	if (!saw_digit)
	{
		return false;
	}
	value = negative ? ::std::uint_least64_t{} - result : result;
	return true;
}

// Binary/octal/hex always show the bit pattern.  Decimal shows the signed
// two's-complement value when signed_mode is set, like Windows Calculator.
void write_value(::std::uint_least64_t raw, ::std::uint_least32_t bits, ::std::uint_least32_t radix,
				 bool signed_mode) noexcept
{
	raw &= width_mask(bits);
	char digits[out_capacity];
	::std::uint_least32_t len{};
	if (radix == 10)
	{
		if (signed_mode && (raw & (::std::uint_least64_t{1} << (bits - 1))) != 0)
		{
			digits[len++] = '-';
			raw = (~raw + 1u) & width_mask(bits);
		}
		char reverse[out_capacity];
		::std::uint_least32_t rlen{};
		do
		{
			reverse[rlen++] = static_cast<char>('0' + raw % 10u);
			raw /= 10u;
		} while (raw != 0);
		while (rlen != 0)
		{
			digits[len++] = reverse[--rlen];
		}
	}
	else
	{
		char const* alphabet = "0123456789ABCDEF";
		char reverse[out_capacity];
		::std::uint_least32_t rlen{};
		do
		{
			reverse[rlen++] = alphabet[raw % static_cast<::std::uint_least64_t>(radix)];
			raw /= static_cast<::std::uint_least64_t>(radix);
		} while (raw != 0);
		// Windows Calculator shows the full register width in hex/octal/binary.
		::std::uint_least32_t const glyphs = radix == 16 ? bits / 4u
											  : radix == 8 ? (bits + 2u) / 3u
														   : bits;
		while (rlen < glyphs)
		{
			reverse[rlen++] = '0';
		}
		while (rlen != 0)
		{
			digits[len++] = reverse[--rlen];
		}
	}
	set_out(digits, len);
}

::std::uint_least64_t bswap_width(::std::uint_least64_t v, ::std::uint_least32_t bits) noexcept
{
	if (bits == 8)
	{
		return static_cast<::std::uint_least8_t>(v);
	}
	if (bits == 16)
	{
		return static_cast<::std::uint_least16_t>(::std::byteswap(static_cast<::std::uint_least16_t>(v)));
	}
	if (bits == 32)
	{
		return static_cast<::std::uint_least32_t>(::std::byteswap(static_cast<::std::uint_least32_t>(v)));
	}
	return ::std::byteswap(v);
}

::std::uint_least64_t rotl_width(::std::uint_least64_t v, ::std::uint_least32_t count,
								::std::uint_least32_t bits) noexcept
{
	if (bits == 8)
	{
		return static_cast<::std::uint_least8_t>(::std::rotl(static_cast<::std::uint_least8_t>(v), static_cast<int>(count)));
	}
	if (bits == 16)
	{
		return static_cast<::std::uint_least16_t>(::std::rotl(static_cast<::std::uint_least16_t>(v), static_cast<int>(count)));
	}
	if (bits == 32)
	{
		return static_cast<::std::uint_least32_t>(::std::rotl(static_cast<::std::uint_least32_t>(v), static_cast<int>(count)));
	}
	return ::std::rotl(v, static_cast<int>(count));
}

::std::uint_least64_t rotr_width(::std::uint_least64_t v, ::std::uint_least32_t count,
								::std::uint_least32_t bits) noexcept
{
	if (bits == 8)
	{
		return static_cast<::std::uint_least8_t>(::std::rotr(static_cast<::std::uint_least8_t>(v), static_cast<int>(count)));
	}
	if (bits == 16)
	{
		return static_cast<::std::uint_least16_t>(::std::rotr(static_cast<::std::uint_least16_t>(v), static_cast<int>(count)));
	}
	if (bits == 32)
	{
		return static_cast<::std::uint_least32_t>(::std::rotr(static_cast<::std::uint_least32_t>(v), static_cast<int>(count)));
	}
	return ::std::rotr(v, static_cast<int>(count));
}

::std::uint_least64_t countl_width(::std::uint_least64_t v, ::std::uint_least32_t bits, bool ones) noexcept;
::std::uint_least64_t countr_one_width(::std::uint_least64_t v, ::std::uint_least32_t bits) noexcept;

// Unary operations, in the same order as the JS UNARY table:
// NOT NEG BSWAP BIT_CEIL BIT_FLOOR BIT_WIDTH HAS_SINGLE_BIT POPCOUNT
// COUNT_L_ZERO COUNT_L_ONE COUNT_R_ZERO COUNT_R_ONE.
::std::uint_least64_t unary_op(::std::uint_least32_t op, ::std::uint_least64_t v,
							  ::std::uint_least32_t bits) noexcept
{
	switch (op)
	{
	case 0:
		return ~v;
	case 1:
		return ::std::uint_least64_t{} - v;
	case 2:
		return bswap_width(v, bits);
	case 3: // bit_ceil
		if (v <= 1u)
		{
			return 1u;
		}
		if (v > (::std::uint_least64_t{1} << (bits - 1)))
		{
			fail(3, "bit_ceil overflow");
			return 0;
		}
		return ::std::uint_least64_t{1} << (64 - ::std::countl_zero(v - 1u));
	case 4: // bit_floor
		return v == 0 ? 0u : ::std::uint_least64_t{1} << (63 - ::std::countl_zero(v));
	case 5: // bit_width
		return 64u - ::std::countl_zero(v);
	case 6: // has_single_bit
		return ::std::has_single_bit(v) ? 1u : 0u;
	case 7:
		return ::std::popcount(v);
	case 8:
		return countl_width(v, bits, false);
	case 9:
		return countl_width(v, bits, true);
	case 10:
		return ::std::countr_zero(v) == 64 ? bits : ::std::countr_zero(v);
	case 11:
		return countr_one_width(v, bits);
	default:
		fail(4, "unknown unary operation");
		return 0;
	}
}

::std::uint_least64_t countl_width(::std::uint_least64_t v, ::std::uint_least32_t bits, bool ones) noexcept
{
	if (bits == 8)
	{
		auto const x = static_cast<::std::uint_least8_t>(v);
		return ones ? ::std::countl_one(x) : ::std::countl_zero(x);
	}
	if (bits == 16)
	{
		auto const x = static_cast<::std::uint_least16_t>(v);
		return ones ? ::std::countl_one(x) : ::std::countl_zero(x);
	}
	if (bits == 32)
	{
		auto const x = static_cast<::std::uint_least32_t>(v);
		return ones ? ::std::countl_one(x) : ::std::countl_zero(x);
	}
	return ones ? ::std::countl_one(v) : ::std::countl_zero(v);
}

::std::uint_least64_t countr_one_width(::std::uint_least64_t v, ::std::uint_least32_t bits) noexcept
{
	if (bits == 8)
	{
		return ::std::countr_one(static_cast<::std::uint_least8_t>(v));
	}
	if (bits == 16)
	{
		return ::std::countr_one(static_cast<::std::uint_least16_t>(v));
	}
	if (bits == 32)
	{
		return ::std::countr_one(static_cast<::std::uint_least32_t>(v));
	}
	return ::std::countr_one(v);
}

::std::int_least64_t sign_extend(::std::uint_least64_t v, ::std::uint_least32_t bits) noexcept
{
	if (bits == 64)
	{
		return static_cast<::std::int_least64_t>(v);
	}
	::std::uint_least64_t const sign = ::std::uint_least64_t{1} << (bits - 1);
	v &= width_mask(bits);
	return static_cast<::std::int_least64_t>((v ^ sign) - sign);
}

// ADD SUB MUL DIV MOD AND OR XOR NAND NOR MIN MAX.
::std::uint_least64_t binary_op(::std::uint_least32_t op, ::std::uint_least64_t a, ::std::uint_least64_t b,
							   ::std::uint_least32_t bits, bool signed_mode) noexcept
{
	switch (op)
	{
	case 0:
		return a + b;
	case 1:
		return a - b;
	case 2:
		return a * b;
	case 3:
		if (b == 0)
		{
			fail(2, "division by zero");
			return 0;
		}
		if (signed_mode)
		{
			::std::int_least64_t const x = sign_extend(a, bits);
			::std::int_least64_t const y = sign_extend(b, bits);
			if (x == (::std::int_least64_t{1} << 63) && y == -1)
			{
				fail(3, "division overflow");
				return 0;
			}
			return static_cast<::std::uint_least64_t>(x / y);
		}
		return a / b;
	case 4:
		if (b == 0)
		{
			fail(2, "division by zero");
			return 0;
		}
		if (signed_mode)
		{
			::std::int_least64_t const x = sign_extend(a, bits);
			::std::int_least64_t const y = sign_extend(b, bits);
			if (x == (::std::int_least64_t{1} << 63) && y == -1)
			{
				return 0;
			}
			return static_cast<::std::uint_least64_t>(x % y);
		}
		return a % b;
	case 5:
		return a & b;
	case 6:
		return a | b;
	case 7:
		return a ^ b;
	case 8:
		return ~(a & b);
	case 9:
		return ~(a | b);
	case 10:
		return a < b ? a : b;
	case 11:
		return a > b ? a : b;
	default:
		fail(4, "unknown binary operation");
		return 0;
	}
}

// SHL SHR SAR ROTL ROTR.
::std::uint_least64_t shift_op(::std::uint_least32_t op, ::std::uint_least64_t v, ::std::uint_least32_t count,
							  ::std::uint_least32_t bits) noexcept
{
	v &= width_mask(bits);
	::std::uint_least32_t const effective = bits == 64 ? count : count % bits;
	switch (op)
	{
	case 0:
		return count >= bits ? 0u : (v << effective) & width_mask(bits);
	case 1:
		return count >= bits ? 0u : v >> effective;
	case 2:
	{
		::std::int_least64_t const signed_value = sign_extend(v, bits);
		if (count >= bits)
		{
			return v & (::std::uint_least64_t{1} << (bits - 1)) ? width_mask(bits) : 0u;
		}
		return static_cast<::std::uint_least64_t>(signed_value >> effective) & width_mask(bits);
	}
	case 3:
		return rotl_width(v, effective, bits);
	case 4:
		return rotr_width(v, effective, bits);
	default:
		fail(4, "unknown shift operation");
		return 0;
	}
}

// Rotate through carry (the fourth shift mode in Windows Calculator).
::std::uint_least64_t rotate_carry(::std::uint_least64_t v, ::std::uint_least32_t count,
								   ::std::uint_least32_t bits, bool left, ::std::uint_least32_t carry_in,
								   ::std::uint_least32_t& carry_out) noexcept
{
	v &= width_mask(bits);
	::std::uint_least32_t carry = carry_in ? 1u : 0u;
	for (::std::uint_least32_t step{}; step != count % bits; ++step)
	{
		if (left)
		{
			::std::uint_least32_t const next = static_cast<::std::uint_least32_t>((v >> (bits - 1)) & 1u);
			v = ((v << 1) & width_mask(bits)) | carry;
			carry = next;
		}
		else
		{
			::std::uint_least32_t const next = static_cast<::std::uint_least32_t>(v & 1u);
			v = (v >> 1) | (carry << (bits - 1));
			carry = next;
		}
	}
	carry_out = carry;
	return v;
}

template <typename F>
::std::int_least32_t run(F&& f) noexcept
{
	clear_error();
	out_length = 0;
	f();
	return err_pending ? -1 : 0;
}

bool read_value(::std::uint_least8_t* p, ::std::uint_least32_t n, ::std::uint_least32_t radix,
				::std::uint_least32_t bits, ::std::uint_least64_t& v) noexcept
{
	if (!valid_width(bits))
	{
		fail(4, "invalid word size");
		return false;
	}
	if (!parse_value(p, n, radix, v))
	{
		fail(1, "invalid number for this base");
		return false;
	}
	v &= width_mask(bits);
	return true;
}

// fast_io.floating parsing/printing.  The module object defines
// fp_scan_decimal / to_decimal_binary64 and must be linked into the wasm.
void print_float(double value, ::std::uint_least32_t mode, ::std::uint_least32_t precision) noexcept
{
	::fast_io::u8string text;
	try
	{
		::fast_io::u8ostring_ref_fast_io writer{__builtin_addressof(text)};
		if (mode == 1)
		{
			::fast_io::io::print(writer, ::fast_io::mnp::fixed(value, precision));
		}
		else if (mode == 2)
		{
			::fast_io::io::print(writer, ::fast_io::mnp::scientific(value, precision));
		}
		else if (mode == 3)
		{
			::fast_io::io::print(writer, ::fast_io::mnp::decimal(value));
		}
		else
		{
			::fast_io::io::print(writer, ::fast_io::mnp::general(value));
		}
	}
	catch throws(::std::error e)
	{
		fail(6, "floating point print failed");
		return;
	}
	set_out(reinterpret_cast<char const*>(text.data()), static_cast<::std::uint_least32_t>(text.size()));
}
} // namespace

extern "C"
{

[[__gnu__::__visibility__("default")]] ::std::uint_least32_t pwa_calc_version() noexcept
{
	return 2;
}

[[__gnu__::__visibility__("default")]] void* pwa_calc_alloc(::std::size_t n) noexcept
{
	return ::std::malloc(n);
}

[[__gnu__::__visibility__("default")]] void pwa_calc_free(void* p) noexcept
{
	::std::free(p);
}

[[__gnu__::__visibility__("default")]] char const* pwa_calc_out_ptr() noexcept
{
	return out_buffer;
}

[[__gnu__::__visibility__("default")]] ::std::uint_least32_t pwa_calc_out_len() noexcept
{
	return out_length;
}

[[__gnu__::__visibility__("default")]] ::std::uint_least32_t pwa_calc_error_pending() noexcept
{
	return err_pending ? 1u : 0u;
}

[[__gnu__::__visibility__("default")]] ::std::uint_least32_t pwa_calc_error_code() noexcept
{
	return err_code;
}

[[__gnu__::__visibility__("default")]] char const* pwa_calc_error_ptr() noexcept
{
	return err_buffer;
}

[[__gnu__::__visibility__("default")]] ::std::uint_least32_t pwa_calc_error_len() noexcept
{
	return err_length;
}

[[__gnu__::__visibility__("default")]] void pwa_calc_error_clear() noexcept
{
	clear_error();
}

// Read a decimal string with fast_io's shortest-roundtrip scanner.  The
// returned double is an IEEE-754 binary64 value; NaN means the text was not
// a complete number (the error channel carries the details).
[[__gnu__::__visibility__("default")]] double pwa_calc_float_parse(::std::uint_least8_t* p,
																  ::std::uint_least32_t n) noexcept
{
	clear_error();
	try
	{
		return ::fast_io::u8to<double>(::std::u8string_view(reinterpret_cast<char8_t const*>(p), n));
	}
	catch throws(::std::error e)
	{
		fail(1, "invalid floating point number");
		return ::std::numeric_limits<double>::quiet_NaN();
	}
}

// mode: 0 general, 1 fixed(precision), 2 scientific(precision), 3 decimal.
[[__gnu__::__visibility__("default")]] ::std::int_least32_t pwa_calc_float_format(
	double value, ::std::uint_least32_t mode, ::std::uint_least32_t precision) noexcept
{
	return run([&] { print_float(value, mode, precision); });
}

[[__gnu__::__visibility__("default")]] ::std::int_least32_t pwa_calc_convert(
	::std::uint_least8_t* p, ::std::uint_least32_t n, ::std::uint_least32_t from_radix,
	::std::uint_least32_t to_radix, ::std::uint_least32_t bits, ::std::uint_least32_t signed_mode) noexcept
{
	return run([&] {
		::std::uint_least64_t v{};
		if (read_value(p, n, from_radix, bits, v))
		{
			write_value(v, bits, to_radix, signed_mode != 0);
		}
	});
}

[[__gnu__::__visibility__("default")]] ::std::int_least32_t pwa_calc_unary(
	::std::uint_least32_t op, ::std::uint_least8_t* p, ::std::uint_least32_t n, ::std::uint_least32_t in_radix,
	::std::uint_least32_t out_radix, ::std::uint_least32_t bits, ::std::uint_least32_t signed_mode) noexcept
{
	return run([&] {
		::std::uint_least64_t v{};
		if (read_value(p, n, in_radix, bits, v))
		{
			::std::uint_least64_t const result = unary_op(op, v, bits);
			if (!err_pending)
			{
				write_value(result, bits, out_radix, signed_mode != 0);
			}
		}
	});
}

[[__gnu__::__visibility__("default")]] ::std::int_least32_t pwa_calc_binary(
	::std::uint_least32_t op, ::std::uint_least8_t* a, ::std::uint_least32_t an, ::std::uint_least8_t* b,
	::std::uint_least32_t bn, ::std::uint_least32_t radix, ::std::uint_least32_t bits,
	::std::uint_least32_t signed_mode) noexcept
{
	return run([&] {
		::std::uint_least64_t x{};
		::std::uint_least64_t y{};
		if (!read_value(a, an, radix, bits, x))
		{
			return;
		}
		if (!read_value(b, bn, radix, bits, y))
		{
			return;
		}
		::std::uint_least64_t const result = binary_op(op, x, y, bits, signed_mode != 0);
		if (!err_pending)
		{
			write_value(result, bits, radix, signed_mode != 0);
		}
	});
}

[[__gnu__::__visibility__("default")]] ::std::int_least32_t pwa_calc_shift(
	::std::uint_least32_t op, ::std::uint_least8_t* p, ::std::uint_least32_t n, ::std::uint_least32_t count,
	::std::uint_least32_t radix, ::std::uint_least32_t bits, ::std::uint_least32_t signed_mode) noexcept
{
	return run([&] {
		::std::uint_least64_t v{};
		if (read_value(p, n, radix, bits, v))
		{
			::std::uint_least64_t const result = shift_op(op, v, count, bits);
			if (!err_pending)
			{
				write_value(result, bits, radix, signed_mode != 0);
			}
		}
	});
}

[[__gnu__::__visibility__("default")]] ::std::int_least32_t pwa_calc_bit_flip(
	::std::uint_least8_t* p, ::std::uint_least32_t n, ::std::uint_least32_t index, ::std::uint_least32_t radix,
	::std::uint_least32_t bits, ::std::uint_least32_t signed_mode) noexcept
{
	return run([&] {
		::std::uint_least64_t v{};
		if (!read_value(p, n, radix, bits, v))
		{
			return;
		}
		if (index >= bits)
		{
			fail(4, "bit index out of range");
			return;
		}
		write_value(v ^ (::std::uint_least64_t{1} << index), bits, radix, signed_mode != 0);
	});
}

// lo/hi pair avoids JavaScript float precision loss when reading a QWORD.
[[__gnu__::__visibility__("default")]] ::std::int_least32_t pwa_calc_parts(
	::std::uint_least8_t* p, ::std::uint_least32_t n, ::std::uint_least32_t radix, ::std::uint_least32_t bits,
	::std::uint_least32_t* lo, ::std::uint_least32_t* hi) noexcept
{
	return run([&] {
		::std::uint_least64_t v{};
		if (read_value(p, n, radix, bits, v))
		{
			*lo = static_cast<::std::uint_least32_t>(v);
			*hi = static_cast<::std::uint_least32_t>(v >> 32);
		}
	});
}

// Rotate through carry.  op: 0 = ROLC, 1 = RORC.  carry_out is written to
// the wasm pointer supplied by the caller.
[[__gnu__::__visibility__("default")]] ::std::int_least32_t pwa_calc_rotate_carry(
	::std::uint_least8_t* p, ::std::uint_least32_t n, ::std::uint_least32_t op, ::std::uint_least32_t count,
	::std::uint_least32_t radix, ::std::uint_least32_t bits, ::std::uint_least32_t signed_mode,
	::std::uint_least32_t carry_in, ::std::uint_least32_t* carry_out) noexcept
{
	return run([&] {
		::std::uint_least64_t v{};
		if (!read_value(p, n, radix, bits, v))
		{
			return;
		}
		::std::uint_least32_t next_carry{};
		::std::uint_least64_t const result = rotate_carry(v, count, bits, op == 0, carry_in, next_carry);
		*carry_out = next_carry;
		write_value(result, bits, radix, signed_mode != 0);
	});
}

} // extern "C"
