export interface CostInput {
  /** Amount actually received after upfront fees. This is the real principal. */
  received: number;
  /** One amount per instalment; summed. */
  repayments: number[];
  /** Days from receiving the money to the final due date. */
  days: number;
  applied?: number;
}
export interface CostStep { label: string; formula: string; value: string }
export type CostResult =
  | { ok: true; received: number; totalRepay: number; days: number; cost: number; periodRate: number; simpleAnnual: number; compoundAnnual: number; upfrontDeducted: number | null; steps: CostStep[]; note?: string }
  | { ok: false; reason: string };

const ngn = (n: number) => "₦" + Math.round(n).toLocaleString("en-NG");
const pct = (n: number, d = 1) => (n * 100 >= 1_000_000 ? "over 1,000,000%" : (n * 100).toLocaleString("en-NG", { maximumFractionDigits: d }) + "%");

export function daysBetween(fromISO: string, toISO: string): number {
  const f = Date.parse(fromISO.slice(0, 10) + "T00:00:00Z"), t = Date.parse(toISO.slice(0, 10) + "T00:00:00Z");
  return Math.round((t - f) / 86_400_000);
}

export function trueCost(inp: Partial<CostInput>): CostResult {
  const { received, repayments, days, applied } = inp;
  if (!Number.isFinite(received) || (received as number) <= 0) return { ok: false, reason: "Amount received must be more than zero." };
  if (!repayments?.length || repayments.some((r) => !Number.isFinite(r) || r <= 0)) return { ok: false, reason: "Total to repay is missing or not valid." };
  if (!Number.isFinite(days) || (days as number) <= 0) return { ok: false, reason: "Number of days must be more than zero." };
  const rec = received as number, d = days as number;
  const total = repayments.reduce((a, b) => a + b, 0);
  const cost = total - rec;
  if (cost <= 0) return { ok: false, reason: "The amount to repay is not more than the amount received, so there is no cost to calculate." };
  const period = cost / rec;
  const simple = (period * 365) / d;
  const compound = Math.pow(1 + period, 365 / d) - 1;
  const upfront = applied != null && Number.isFinite(applied) && applied > rec ? applied - rec : null;
  const steps: CostStep[] = [
    ...(upfront != null ? [{ label: "Taken off before you got the money", formula: `${ngn(applied!)} applied − ${ngn(rec)} received`, value: ngn(upfront) }] : []),
    { label: "Amount actually received (real principal)", formula: "as entered", value: ngn(rec) },
    { label: "Total to repay", formula: repayments.length > 1 ? repayments.map(ngn).join(" + ") : "as entered", value: ngn(total) },
    { label: "Cost of the loan", formula: `${ngn(total)} − ${ngn(rec)}`, value: ngn(cost) },
    { label: `Cost for ${d} day${d === 1 ? "" : "s"}`, formula: `${ngn(cost)} ÷ ${ngn(rec)}`, value: pct(period) },
    { label: "Simple annual rate", formula: `${pct(period)} × 365 ÷ ${d}`, value: pct(simple, 0) },
    { label: "Compound annual rate, if this loan were rolled over all year", formula: `(1 + ${pct(period)})^(365 ÷ ${d}) − 1`, value: pct(compound, 0) },
  ];
  return {
    ok: true, received: rec, totalRepay: total, days: d, cost, periodRate: period, simpleAnnual: simple, compoundAnnual: compound, upfrontDeducted: upfront, steps,
    ...(repayments.length > 1 ? { note: "Several instalments were added together and measured to the final due date. This is a simplification." } : {}),
  };
}
