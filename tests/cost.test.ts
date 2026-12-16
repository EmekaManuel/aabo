import { describe, it, expect } from "vitest";
import { trueCost, daysBetween } from "../lib/cost";

describe("true cost", () => {
  it("matches the CLAUDE.md example: received 8,500, repay 13,000 in 7 days", () => {
    const r = trueCost({ applied: 10000, received: 8500, repayments: [13000], days: 7 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.cost).toBe(4500);
    expect(r.periodRate).toBeCloseTo(0.5294, 4);
    expect(r.simpleAnnual * 100).toBeCloseTo(2760.5, 0);
    expect(r.upfrontDeducted).toBe(1500);
    expect(r.compoundAnnual).toBeGreaterThan(r.simpleAnnual);
    expect(r.steps.map((s) => s.value)).toContain("₦4,500");
  });
  it("sums instalments and flags the simplification", () => {
    const r = trueCost({ received: 10000, repayments: [6000, 6000], days: 30 });
    expect(r.ok && r.totalRepay).toBe(12000);
    expect(r.ok && r.note).toMatch(/simplification/);
  });
  it("rejects zero, negative, missing and no-cost inputs", () => {
    for (const bad of [
      { received: 0, repayments: [100], days: 7 },
      { received: -5, repayments: [100], days: 7 },
      { repayments: [100], days: 7 },
      { received: 100, repayments: [], days: 7 },
      { received: 100, repayments: [0], days: 7 },
      { received: 100, repayments: [100], days: 0 },
      { received: 100, repayments: [100], days: NaN },
      { received: 100, repayments: [90], days: 7 },
      { received: 100, repayments: [100], days: 7 },
    ]) expect(trueCost(bad).ok).toBe(false);
  });
  it("omits upfront when applied is not larger than received", () => {
    const r = trueCost({ applied: 8500, received: 8500, repayments: [13000], days: 7 });
    expect(r.ok && r.upfrontDeducted).toBe(null);
  });
  it("counts days between dates", () => {
    expect(daysBetween("2026-12-01", "2026-12-08")).toBe(7);
    expect(daysBetween("2026-12-01T22:00", "2026-12-08T01:00")).toBe(7);
  });
});
