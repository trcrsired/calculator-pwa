// Dollar-cost averaging vs one-time investment, with a single end-of-term
// capital-gains tax.  Pure float64 maths; no DOM, no storage.

function number(value, name, allowZero = false) {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n < 0 || (n === 0 && !allowZero)) {
    throw new Error(`${name} must be ${allowZero ? "non-negative" : "positive"}`);
  }
  return n;
}

export function analyze({
  total,
  months,
  periodsPerYear = 12,
  annualReturnPct = 0,
  taxRatePct = 0,
} = {}) {
  const amount = number(total, "amount");
  const duration = number(months, "months");
  if (duration > 1200) throw new Error("months must be at most 1200");
  const periods = number(periodsPerYear, "periods per year");
  const returnPct = typeof annualReturnPct === "number" ? annualReturnPct : Number(annualReturnPct);
  if (!Number.isFinite(returnPct) || returnPct <= -100) throw new Error("return must be greater than -100%");
  const taxRate = number(taxRatePct, "tax rate", true);
  if (taxRate > 100) throw new Error("tax rate must be at most 100%");

  const years = duration / 12;
  const growth = 1 + returnPct / 100;
  const count = Math.max(1, Math.round(years * periods));
  const contribution = amount / count;
  const periodGrowth = Math.pow(growth, 1 / periods);

  const lumpFinal = amount * Math.pow(growth, years);
  let dcaFinal = 0;
  // Each slice is bought at the start of its period, so it grows for at
  // least one period.  Loop instead of a closed form to stay clear at r ~ 0.
  for (let index = 0; index < count; ++index) {
    dcaFinal += contribution * Math.pow(periodGrowth, index + 1);
  }

  const taxFor = (final) => Math.max(0, final - amount) * (taxRate / 100);
  const effective = (final) => (years > 0 && final > 0 ? Math.pow(final / amount, 1 / years) - 1 : 0);

  const summarize = (final) => {
    const tax = taxFor(final);
    return {
      principal: amount,
      finalPreTax: final,
      gain: final - amount,
      tax,
      afterTax: final - tax,
      effective: effective(final - tax),
    };
  };

  const lump = summarize(lumpFinal);
  const dca = summarize(dcaFinal);
  const difference = lump.afterTax - dca.afterTax;
  return {
    years, periods: count, contribution, taxRate,
    lump, dca, difference,
    winner: Math.abs(difference) < 1e-9 ? "equal" : difference > 0 ? "lump" : "dca",
  };
}
