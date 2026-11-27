// Distilled-water machine vs bottled water — offline float64 cost model.
// Defaults: 4 litres in 4 hours at 700 W, electricity $0.20/kWh, a $60
// machine plus $20 citric acid (good for at least 2 years), and bottled
// water at $2 per 500 mL.  Machine and cleanup are charged monthly.

export const DEFAULTS = Object.freeze({
  hoursPerCycle: 4,
  litersPerCycle: 4,
  powerW: 700,
  pricePerKwh: 0.2,
  bottleMl: 500,
  bottlePrice: 2,
  dailyLiters: 2,
  machinePrice: 60,
  cleanupPrice: 20,
  cleanupMonths: 24,
  daysPerMonth: 30,
  // A "supposed" RO machine: $300 up front, replaceable core, wasteful.
  roMachinePrice: 300,
  roMachineMonths: 24,
  roMembranePrice: 100,
  roMembraneMonths: 12,
  roWasteRatio: 3,
  roTapPricePer1000L: 1,
  roElectricityPerMonth: 0,
});

function number(value, name, allowZero = false) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0 || (n === 0 && !allowZero)) {
    throw new Error(`${name} must be ${allowZero ? "non-negative" : "positive"}`);
  }
  return n;
}

// Every monetary figure is in the same currency as pricePerKwh / bottlePrice.
// Machine and citric-acid costs are spread over `cleanupMonths` and charged
// once per month, together with the month's electricity.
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
  const cleanupPrice = number(values.cleanupPrice, "cleanup price", true);
  const months = number(values.cleanupMonths, "cleanup lifetime months");
  const daysPerMonth = number(values.daysPerMonth, "days per month");

  const kwhPerCycle = (watts / 1000) * hours;
  const kwhPerLiter = kwhPerCycle / liters;
  const costPerCycle = kwhPerCycle * kwhPrice;
  const electricityPerLiter = costPerCycle / liters;

  const bottleLiters = bottleMl / 1000;
  const bottledPerLiter = bottlePrice / bottleLiters;

  // Monthly budgeting: one charge for the machine, one for citric acid,
  // plus however many distillation cycles the month needs.
  const litersPerMonth = dailyLiters * daysPerMonth;
  const cyclesPerMonth = litersPerMonth / liters;
  const kwhPerMonth = kwhPerCycle * cyclesPerMonth;
  const electricityPerMonth = kwhPerMonth * kwhPrice;
  const machinePerMonth = machinePrice / months;
  const cleanupPerMonth = cleanupPrice / months;
  const overheadPerMonth = machinePerMonth + cleanupPerMonth;
  const monthlyTotal = electricityPerMonth + overheadPerMonth;

  const electricityPerBottle = electricityPerLiter * bottleLiters;
  const costPerLiter = litersPerMonth > 0 ? monthlyTotal / litersPerMonth : Infinity;
  const costPerBottle = costPerLiter * bottleLiters;

  const savingPerLiter = bottledPerLiter - costPerLiter;
  const savingPerBottle = bottlePrice - costPerBottle;
  const monthlySaving = bottledPerLiter * litersPerMonth - monthlyTotal;
  const yearlySaving = monthlySaving * 12;
  const dailySaving = litersPerMonth > 0 ? monthlySaving / daysPerMonth : 0;

  const upfront = machinePrice + cleanupPrice;
  const paybackLiters = savingPerLiter > 0 ? upfront / savingPerLiter : null;
  const paybackMonths = paybackLiters !== null && litersPerMonth > 0
    ? paybackLiters / litersPerMonth
    : null;

  return {
    kwhPerCycle, kwhPerLiter, kwhPerMonth, minutesPerLiter: (hours / liters) * 60,
    costPerCycle, electricityPerLiter, electricityPerBottle, electricityPerMonth,
    machinePerMonth, cleanupPerMonth, overheadPerMonth, monthlyTotal,
    litersPerMonth, cyclesPerMonth, bottleMl,
    cyclesPerDay: liters > 0 ? dailyLiters / liters : 0,
    dailyHours: liters > 0 ? (dailyLiters / liters) * hours : 0,
    // All-electricity input ends up as heat in the room.
    heatPerMonth: kwhPerMonth,
    bottledPerLiter, bottledPerBottle: bottlePrice,
    costPerLiter, costPerBottle, savingPerLiter, savingPerBottle,
    dailySaving, monthlySaving, yearlySaving,
    ratio: costPerLiter > 0 ? bottledPerLiter / costPerLiter : Infinity,
    upfront, paybackLiters, paybackMonths,
    breakEvenLiters: paybackLiters, breakEvenDays: paybackMonths !== null ? paybackMonths * daysPerMonth : null,
    cheaper: savingPerLiter > 0,
  };
}

// A deliberately pessimistic "supposed RO machine": expensive hardware,
// a replaceable core, and several litres of tap water wasted per litre of
// product.  Compare it with the all-in distilled cost on the same usage.
export function analyzeRO(input = {}) {
  const values = { ...DEFAULTS, ...input };
  const distilledResult = analyze(values);
  const machinePrice = number(values.roMachinePrice, "RO machine price", true);
  const machineMonths = number(values.roMachineMonths, "RO machine lifetime months");
  const membranePrice = number(values.roMembranePrice, "RO membrane price", true);
  const membraneMonths = number(values.roMembraneMonths, "RO membrane lifetime months");
  const wasteRatio = number(values.roWasteRatio, "RO waste ratio", true);
  const tapPrice = number(values.roTapPricePer1000L, "tap water price", true);
  const electricity = number(values.roElectricityPerMonth, "RO electricity", true);

  const litersPerMonth = distilledResult.litersPerMonth;
  const wasteLitersPerMonth = litersPerMonth * wasteRatio;
  const machinePerMonth = machinePrice / machineMonths;
  const membranePerMonth = membranePrice / membraneMonths;
  const tapPerMonth = (wasteLitersPerMonth / 1000) * tapPrice;
  const totalPerMonth = machinePerMonth + membranePerMonth + tapPerMonth + electricity;
  const perLiter = litersPerMonth > 0 ? totalPerMonth / litersPerMonth : Infinity;
  const bottleLiters = distilledResult.bottleMl / 1000;
  const perBottle = perLiter * bottleLiters;
  const vsDistilledPerLiter = perLiter - distilledResult.costPerLiter;
  const vsBottledPerLiter = perLiter - distilledResult.bottledPerLiter;

  return {
    litersPerMonth, wasteRatio, wasteLitersPerMonth,
    machinePerMonth, membranePerMonth, tapPerMonth, electricityPerMonth: electricity,
    totalPerMonth, perLiter, perBottle,
    vsDistilledPerLiter, vsBottledPerLiter,
    distilledPerLiter: distilledResult.costPerLiter,
    bottledPerLiter: distilledResult.bottledPerLiter,
    cheaperThanDistilled: vsDistilledPerLiter < 0,
  };
}
