// Date Calculation mode: calendar-aware difference and add/subtract.
// All dates are handled as plain {year, month, day} records in UTC to avoid
// daylight-saving shifts and locale-dependent parsing.

export function daysInMonth(year, month) {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function isLeapYear(year) {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

export function validDate(date) {
  return Number.isInteger(date.year) && date.year >= 1 && date.year <= 9999 &&
    Number.isInteger(date.month) && date.month >= 1 && date.month <= 12 &&
    Number.isInteger(date.day) && date.day >= 1 && date.day <= daysInMonth(date.year, date.month);
}

export function today() {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export function compare(a, b) {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

function clampDay(year, month, day) {
  return Math.min(day, daysInMonth(year, month));
}

export function addYears(date, years) {
  const year = date.year + years;
  return { year, month: date.month, day: clampDay(year, date.month, date.day) };
}

export function addMonths(date, months) {
  const index = date.year * 12 + (date.month - 1) + months;
  const year = Math.floor(index / 12);
  const month = (index % 12 + 12) % 12 + 1;
  return { year, month, day: clampDay(year, month, date.day) };
}

function serial(date) {
  // Proleptic Gregorian day number; independent of the host timezone.
  const y = date.year - (date.month <= 2 ? 1 : 0);
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = date.month + (date.month > 2 ? -3 : 9);
  const doy = Math.floor((153 * mp + 2) / 5) + date.day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function diffDays(from, to) {
  return serial(to) - serial(from);
}

export function addDays(date, days) {
  const value = serial(date) + days;
  // Inverse of the serial() mapping.
  const z = value + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  let year = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp + (mp < 10 ? 3 : -9);
  year += month <= 2 ? 1 : 0;
  return { year, month, day };
}

export function difference(from, to) {
  if (!validDate(from) || !validDate(to)) throw new Error("Invalid date");
  if (compare(from, to) === 0) {
    return { same: true, years: 0, months: 0, weeks: 0, days: 0, totalDays: 0 };
  }
  const sign = compare(from, to) <= 0 ? 1 : -1;
  const start = sign === 1 ? from : to;
  const end = sign === 1 ? to : from;
  let years = 0;
  while (compare(addYears(start, years + 1), end) <= 0) ++years;
  let cursor = addYears(start, years);
  let months = 0;
  while (compare(addMonths(cursor, months + 1), end) <= 0) ++months;
  cursor = addMonths(cursor, months);
  let weeks = 0;
  while (compare(addDays(cursor, (weeks + 1) * 7), end) <= 0) ++weeks;
  cursor = addDays(cursor, weeks * 7);
  const days = diffDays(cursor, end);
  return {
    same: false,
    years: sign * years,
    months: sign * months,
    weeks: sign * weeks,
    days: sign * days,
    totalDays: sign * diffDays(from, to),
  };
}

export function addToDate(date, { years = 0, months = 0, days = 0, sign = 1 } = {}) {
  if (!validDate(date)) throw new Error("Invalid date");
  const factor = sign < 0 ? -1 : 1;
  // Windows Calculator adds years → months → days but subtracts in the
  // opposite order; keep the same asymmetry for calendar clamping.
  let result = factor > 0 ? addYears(date, years) : addDays(date, -days);
  result = factor > 0 ? addMonths(result, months) : addMonths(result, -months);
  result = factor > 0 ? addDays(result, days) : addYears(result, -years);
  return result;
}

export function formatDate(date) {
  if (!date || !validDate(date)) return "Invalid date";
  const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const weekday = weekdays[new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay()];
  return `${weekday}, ${date.year}-${String(date.month).padStart(2, "0")}-${String(date.day).padStart(2, "0")}`;
}

export function formatDifference(result) {
  if (result.same) return "Same dates";
  const label = (value, singular) => `${Math.abs(value)} ${Math.abs(value) === 1 ? singular : singular + "s"}`;
  const parts = [];
  if (result.years) parts.push(label(result.years, "year"));
  if (result.months) parts.push(label(result.months, "month"));
  if (result.weeks) parts.push(label(result.weeks, "week"));
  if (result.days) parts.push(label(result.days, "day"));
  if (!parts.length) parts.push("0 days");
  let text = parts.join(", ");
  // The all-days line is only shown when the decomposition is non-trivial.
  if (result.years || result.months || result.weeks) {
    text += `\n${Math.abs(result.totalDays)} days total`;
  }
  return text;
}
