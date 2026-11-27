// Unit and currency conversion data, mirroring Microsoft Calculator's
// UnitConverterDataLoader.cs (category order, names, abbreviations and
// factors).  Units with `fun: true` are the "About equal to" novelties.
// Factors express "base units per 1 of this unit".

const unit = (name, abbr, factor, fun = false) => ({ name, abbr, factor, fun });

export const CATEGORIES = [
  {
    id: "volume",
    name: "Volume",
    base: "mL",
    units: [
      unit("Milliliters", "mL", 1),
      unit("Cubic centimeters", "cm³", 1),
      unit("Liters", "L", 1000),
      unit("Cubic meters", "m³", 1e6),
      unit("Teaspoons US", "tsp. (US)", 4.92892159375),
      unit("Tablespoons US", "tbsp. (US)", 14.78676478125),
      unit("Fluid ounces US", "fl oz (US)", 29.5735295625),
      unit("Cups US", "cup (US)", 236.588237),
      unit("Pints US", "pt (US)", 473.176473),
      unit("Quarts US", "qt (US)", 946.352946),
      unit("Gallons US", "gal (US)", 3785.411784),
      unit("Cubic inches", "in³", 16.387064),
      unit("Cubic feet", "ft³", 28316.846592),
      unit("Cubic yards", "yd³", 764554.857984),
      unit("Teaspoons UK", "tsp. (UK)", 5.919388020833333),
      unit("Tablespoons UK", "tbsp. (UK)", 17.7581640625),
      unit("Fluid ounces UK", "fl oz (UK)", 28.4130625),
      unit("Pints UK", "pt (UK)", 568.26125),
      unit("Quarts UK", "qt (UK)", 1136.5225),
      unit("Gallons UK", "gal (UK)", 4546.09),
      unit("coffee cups", "coffee cup", 236.5882, true),
      unit("bathtubs", "bathtub", 378541.2, true),
      unit("swimming pools", "pool", 3.75e9, true),
    ],
  },
  {
    id: "length",
    name: "Length",
    base: "m",
    units: [
      unit("Angstroms", "Å", 1e-10),
      unit("Nanometers", "nm", 1e-9),
      unit("Microns", "µm", 1e-6),
      unit("Millimeters", "mm", 0.001),
      unit("Centimeters", "cm", 0.01),
      unit("Meters", "m", 1),
      unit("Kilometers", "km", 1000),
      unit("Inches", "in", 0.0254),
      unit("Feet", "ft", 0.3048),
      unit("Yards", "yd", 0.9144),
      unit("Miles", "mi", 1609.344),
      unit("Nautical miles", "nmi", 1852),
      unit("paperclips", "paperclip", 0.035052, true),
      unit("hands", "hand", 0.18669, true),
      unit("jumbo jets", "jumbo jet", 76, true),
    ],
  },
  {
    id: "mass",
    name: "Weight and Mass",
    base: "kg",
    units: [
      unit("Carats", "ct", 0.0002),
      unit("Milligrams", "mg", 1e-6),
      unit("Centigrams", "cg", 1e-5),
      unit("Decigrams", "dg", 1e-4),
      unit("Grams", "g", 0.001),
      unit("Dekagrams", "dag", 0.01),
      unit("Hectograms", "hg", 0.1),
      unit("Kilograms", "kg", 1),
      unit("Metric tonnes", "t", 1000),
      unit("Ounces", "oz", 0.028349523125),
      unit("Pounds", "lb", 0.45359237),
      unit("Stone", "st", 6.35029318),
      unit("Short tons US", "ton (US)", 907.18474),
      unit("Long tons UK", "ton (UK)", 1016.0469088),
      unit("snowflakes", "snowflake", 2e-6, true),
      unit("soccer balls", "soccer ball", 0.4325, true),
      unit("elephants", "elephant", 4000, true),
      unit("whales", "whale", 90000, true),
    ],
  },
  {
    id: "temperature",
    name: "Temperature",
    base: "K",
    units: [
      {
        name: "Celsius", abbr: "°C",
        toBase: (v) => v + 273.15, fromBase: (v) => v - 273.15,
      },
      {
        name: "Fahrenheit", abbr: "°F",
        toBase: (v) => (v + 459.67) * 5 / 9, fromBase: (v) => v * 9 / 5 - 459.67,
      },
      {
        name: "Kelvin", abbr: "K",
        toBase: (v) => v, fromBase: (v) => v,
      },
    ],
  },
  {
    id: "energy",
    name: "Energy",
    base: "J",
    units: [
      unit("Electron volts", "eV", 1.602176565e-19),
      unit("Joules", "J", 1),
      unit("Kilojoules", "kJ", 1000),
      unit("Thermal calories", "cal", 4.184),
      unit("Food calories", "kcal", 4184, true),
      unit("Foot-pounds", "ft·lb", 1.3558179483314),
      unit("British thermal units", "BTU", 1055.056),
      unit("batteries", "battery", 9000, true),
      unit("bananas", "banana", 439614, true),
      unit("slices of cake", "cake", 1046700, true),
      unit("Kilowatt-hours", "kWh", 3.6e6),
    ],
  },
  {
    id: "area",
    name: "Area",
    base: "m²",
    units: [
      unit("Square millimeters", "mm²", 1e-6),
      unit("Square centimeters", "cm²", 1e-4),
      unit("Square meters", "m²", 1),
      unit("Hectares", "ha", 1e4),
      unit("Square kilometers", "km²", 1e6),
      unit("Square inches", "in²", 0.00064516),
      unit("Square feet", "ft²", 0.09290304),
      unit("Square yards", "yd²", 0.83612736),
      unit("Acres", "ac", 4046.8564224),
      unit("Square miles", "mi²", 2589988.110336),
      unit("hands", "hand", 0.012516104, true),
      unit("sheets of paper", "sheet", 0.06032246, true),
      unit("soccer fields", "soccer field", 10869.66, true),
      unit("castles", "castle", 100000, true),
      unit("Pyeong", "pyeong", 400 / 121),
    ],
  },
  {
    id: "speed",
    name: "Speed",
    base: "cm/s",
    units: [
      unit("Centimeters per second", "cm/s", 1),
      unit("Meters per second", "m/s", 100),
      unit("Kilometers per hour", "km/h", 100 / 3.6),
      unit("Feet per second", "ft/s", 30.48),
      unit("Miles per hour", "mph", 44.704),
      unit("Knots", "kn", 51.4444),
      unit("Mach", "M", 34030),
      unit("turtles", "turtle", 8.94, true),
      unit("horses", "horse", 2011.5, true),
      unit("jets", "jet", 24585, true),
    ],
  },
  {
    id: "time",
    name: "Time",
    base: "s",
    units: [
      unit("Microseconds", "µs", 1e-6),
      unit("Milliseconds", "ms", 0.001),
      unit("Seconds", "s", 1),
      unit("Minutes", "min", 60),
      unit("Hours", "hr", 3600),
      unit("Days", "d", 86400),
      unit("Weeks", "wk", 604800),
      unit("Years", "yr", 31557600),
    ],
  },
  {
    id: "power",
    name: "Power",
    base: "W",
    units: [
      unit("Watts", "W", 1),
      unit("Kilowatts", "kW", 1000),
      unit("Horsepower US", "hp (US)", 745.6998715822702),
      unit("Foot-pounds/minute", "ft·lb/min", 0.0225969658055233),
      unit("BTUs/minute", "BTU/min", 17.58426666666667),
      unit("light bulbs", "light bulb", 60, true),
      unit("horses", "horse", 745.7, true),
      unit("train engines", "train engine", 2982799.486329081, true),
    ],
  },
  {
    id: "data",
    name: "Data",
    base: "MB",
    units: [
      unit("Bits", "b", 1.25e-7),
      unit("Nibble", "nybl", 5e-7),
      unit("Bytes", "B", 1e-6),
      unit("Kilobits", "Kb", 1.25e-4),
      unit("Kibibits", "Ki", 1.28e-4),
      unit("Kilobytes", "KB", 0.001),
      unit("Kibibytes", "KiB", 0.001024),
      unit("Megabits", "Mb", 0.125),
      unit("Mebibits", "Mi", 0.131072),
      unit("Megabytes", "MB", 1),
      unit("Mebibytes", "MiB", 1.048576),
      unit("Gigabits", "Gb", 125),
      unit("Gibibits", "Gi", 134.217728),
      unit("floppy disks", "floppy", 1.47456, true),
      unit("CDs", "CD", 700, true),
      unit("Gigabytes", "GB", 1000),
      unit("DVDs", "DVD", 4700, true),
      unit("Gibibytes", "GiB", 1073.741824),
      unit("Terabits", "Tb", 125000),
      unit("Tebibits", "Ti", 137438.953472),
      unit("Terabytes", "TB", 1e6),
      unit("Tebibytes", "TiB", 1099511.627776),
      unit("Petabits", "Pb", 1.25e8),
      unit("Pebibits", "Pi", 1.37438953472e8),
      unit("Petabytes", "PB", 1e9),
      unit("Pebibytes", "PiB", 1.125899906842624e9),
      unit("Exabits", "Eb", 1.25e11),
      unit("Exbibits", "Ei", 1.40737488355328e11),
      unit("Exabytes", "EB", 1e12),
      unit("Exbibytes", "EiB", 1.152921504606847e12),
      unit("Zettabits", "Zb", 1.25e14),
      unit("Zebibits", "Zi", 1.4411518807585587e14),
      unit("Zettabytes", "ZB", 1e15),
      unit("Zebibytes", "ZiB", 1.1805916207174113e15),
      unit("Yottabits", "Yb", 1.25e17),
      unit("Yobibits", "Yi", 1.4757395258967641e17),
      unit("Yottabytes", "YB", 1e18),
      unit("Yobibytes", "YiB", 1.2089258196146292e18),
    ],
  },
  {
    id: "pressure",
    name: "Pressure",
    base: "atm",
    units: [
      unit("Atmospheres", "atm", 1),
      unit("Bars", "ba", 0.9869232667160128),
      unit("Kilopascals", "kPa", 0.0098692326671601),
      unit("Millimeters of mercury", "mmHg", 0.0013155687145324),
      unit("Pascals", "Pa", 9.869232667160128e-6),
      unit("Pounds per square inch", "psi", 0.068045961016531),
    ],
  },
  {
    id: "angle",
    name: "Angle",
    base: "deg",
    units: [
      unit("Degrees", "deg", 1),
      unit("Radians", "rad", 57.29577951308233),
      unit("Gradians", "grad", 0.9),
    ],
  },
];

// Offline snapshot.  The retail app downloads currency ratios from Bing;
// the developer build in this repository ships fictional planet currencies.
// Both behaviours are represented: real codes with static ratios plus the
// mock planet set selectable from the same list.
export const CURRENCY_USD_RATES = {
  USD: 1, EUR: 0.92, GBP: 0.79, JPY: 149.5, CNY: 7.24, HKD: 7.82,
  KRW: 1340, INR: 83.1, AUD: 1.52, CAD: 1.36, CHF: 0.88, SEK: 10.4,
  NOK: 10.7, DKK: 6.87, PLN: 3.98, TRY: 32.4, RUB: 92.5, BRL: 5.05,
  MXN: 17.1, ZAR: 18.6, SGD: 1.35, NZD: 1.65, TWD: 32.3, THB: 36.2,
  MAR: 1.23456789123456789, MON: 0.617283945617283945,
  NEP: 0.00154320987654321, SAT: 0.308641975308642,
  URA: 3.3950617283950617, VEN: 1110.0, JUP: 1.524, MER: 2.469,
};

const CURRENCY_NAMES = {
  USD: "US Dollar", EUR: "Euro", GBP: "British Pound", JPY: "Japanese Yen",
  CNY: "Chinese Yuan", HKD: "Hong Kong Dollar", KRW: "South Korean Won",
  INR: "Indian Rupee", AUD: "Australian Dollar", CAD: "Canadian Dollar",
  CHF: "Swiss Franc", SEK: "Swedish Krona", NOK: "Norwegian Krone",
  DKK: "Danish Krone", PLN: "Polish Zloty", TRY: "Turkish Lira",
  RUB: "Russian Ruble", BRL: "Brazilian Real", MXN: "Mexican Peso",
  ZAR: "South African Rand", SGD: "Singapore Dollar", NZD: "New Zealand Dollar",
  TWD: "New Taiwan Dollar", THB: "Thai Baht",
  MAR: "The Martian Dollar", MON: "Moon Dollar", NEP: "Neptune Dollar",
  SAT: "Saturn Dollar", URA: "Uranus Dollar", VEN: "Venus Dollar",
  JUP: "Jupiter Gas Money", MER: "Mercury Dollar",
};

export function currencyCategory() {
  return {
    id: "currency",
    name: "Currency",
    base: "USD",
    units: Object.keys(CURRENCY_USD_RATES)
      .sort((a, b) => (CURRENCY_NAMES[a] || a).localeCompare(CURRENCY_NAMES[b] || b))
      .map((code) => ({
        name: CURRENCY_NAMES[code] || code,
        abbr: code,
        factor: CURRENCY_USD_RATES[code],
      })),
  };
}

export function allCategories() {
  return [currencyCategory(), ...CATEGORIES];
}

export function categoryById(id) {
  return allCategories().find((category) => category.id === id) || allCategories()[0];
}

// Negative values are only meaningful in these categories, matching the
// boundary check in Microsoft Calculator's UnitConverterDataLoader.
export function supportsNegative(categoryId) {
  return ["temperature", "power", "angle", "currency"].includes(categoryId);
}

function toBase(unitObject, value) {
  return unitObject.toBase ? unitObject.toBase(value) : value * unitObject.factor;
}

function fromBase(unitObject, value) {
  return unitObject.fromBase ? unitObject.fromBase(value) : value / unitObject.factor;
}

export function convert(value, fromUnit, toUnit) {
  if (!fromUnit || !toUnit) return NaN;
  if (fromUnit === toUnit) return value;
  return fromBase(toUnit, toBase(fromUnit, value));
}
