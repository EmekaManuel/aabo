import { describe, it, expect } from "vitest";
import { deadlines } from "../lib/deadlines";

describe("deadlines", () => {
  const d = deadlines("2026-12-16T09:00:00Z");
  it("computes Reg 22(d) windows", () => {
    expect(d.regulations.resolveBy24h.toISOString()).toBe("2026-12-17T09:00:00.000Z");
    expect(d.regulations.maxBy48h.toISOString()).toBe("2026-12-18T09:00:00.000Z");
  });
  it("computes Guidelines windows", () => {
    expect(d.guidelines.firstResponseBy48h.toISOString()).toBe("2026-12-18T09:00:00.000Z");
    expect(d.guidelines.fullyResolvedBy14d.toISOString()).toBe("2026-12-30T09:00:00.000Z");
  });
  it("gives earliest escalation under each and a conservative one", () => {
    expect(d.earliestEscalation.underRegulations.toISOString()).toBe("2026-12-18T09:00:00.000Z");
    expect(d.earliestEscalation.underGuidelines.toISOString()).toBe("2026-12-30T09:00:00.000Z");
    expect(d.earliestEscalation.conservative.toISOString()).toBe("2026-12-30T09:00:00.000Z");
  });
  it("crosses month and year boundaries", () => {
    expect(deadlines("2026-12-25T00:00:00Z").guidelines.fullyResolvedBy14d.toISOString()).toBe("2027-01-08T00:00:00.000Z");
  });
  it("rejects an invalid date", () => {
    expect(() => deadlines("not a date")).toThrow();
  });
});
