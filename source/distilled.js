// Distilled-water machine vs bottled water — offline float64 cost model.
// Defaults: 4 litres in 4 hours at 700 W, electricity $0.20/kWh,
// compared with 500 mL bottled water at $2.00.

export const DEFAULTS = Object.freeze({
  hoursPerCycle: 4,
  litersPerCycle: 4,
  powerW: 700,
  pricePerKwh: 0.2,
  bottleMl: 500,
  bottlePrice: 2,
  dailyLiters: 2,
  machinePrice: 0,
});

function number(value, name, allowZero = false) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0 || (n === 0 && !allowZero)) {
    throw new Error(`${name} must be ${allowZero ? "non-negative" : "positive"}`);
  }
  return n;
}

// Every monetary figure is in the same currency as pricePerKwh / bottlePrice.
export function analyze(input = {}) {
  const values = { ...DEFAULTS, ...input };
  const hours = number(values.hoursPerCycle, "hours per cycle");
  const liters = number(values.litersPerCycle, "litres per cycle");
  const watts = number(values.powerW, "power");
  const kwhPrice = number(values.pricePerKwh, "electricity price", true);
  const bottleMl = number(values.bottleMl, "bottle volume");
  const bottlePrice = number(values.bottlePrice, "bottle price", true);
  const dailyLiters = number(values.dailyLiters, "daily water use", true);
  const machinePrice = number(values.machinePrice, "machine price", true);

  const kwhPerCycle = (watts / 1000) * hours;
  const kwhPerLiter = kwhPerCycle / liters;
  const costPerCycle = kwhPerCycle * kwhPrice;
  const costPerLiter = costPerCycle / liters;

  const bottleLiters = bottleMl / 1000;
  const costPerBottle = costPerLiter * bottleLiters;
  const bottledPerLiter = bottlePrice / bottleLiters;
  const savingPerLiter = bottledPerLiter - costPerLiter;
  const savingPerBottle = bottlePrice - costPerBottle;

  const dailyCost = costPerLiter * dailyLiters;
  const bottledDailyCost = bottledPerLiter * dailyLiters;
  const dailySaving = savingPerLiter * dailyLiters;
  const monthlySaving = dailySaving * 30;
  const yearlySaving = dailySaving * 365;

  const breakEvenLiters = savingPerLiter > 0 ? machinePrice / savingPerLiter : null;
  const breakEvenDays = breakEvenLiters !== null && dailyLiters > 0
    ? breakEvenLiters / dailyLiters
    : null;

  return {
    kwhPerCycle, kwhPerLiter, minutesPerLiter: (hours / liters) * 60,
    costPerCycle, costPerLiter, costPerBottle, bottleMl,
    bottledPerLiter, bottledPerBottle: bottlePrice,
    savingPerLiter, savingPerBottle,
    dailyCost, bottledDailyCost, dailySaving, monthlySaving, yearlySaving,
    ratio: costPerLiter > 0 ? bottledPerLiter / costPerLiter : Infinity,
    cyclesPerDay: liters > 0 ? dailyLiters / liters : 0,
    dailyHours: (dailyLiters / liters) * hours,
    breakEvenLiters, breakEvenDays,
    cheaper: savingPerLiter > 0,
  };
}
