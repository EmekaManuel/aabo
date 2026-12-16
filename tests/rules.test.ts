import { describe, it, expect } from "vitest";
import { buildLibrary } from "../lib/rules";

const base = { id: "r1", title: "t", source: "s", section: "s1", quote: "a short quote", url: "https://x.gov.ng/a.pdf", applies_when: "when", verified_by: "Ada", verified_on: "2026-12-16" };

describe("rule library", () => {
  it("keeps verified rules", () => {
    const l = buildLibrary([base]);
    expect(l.getRule("r1")?.id).toBe("r1");
    expect(l.excluded).toEqual([]);
  });
  it("rejects unknown ids", () => {
    const l = buildLibrary([base]);
    expect(l.getRule("made-up")).toBeUndefined();
    expect(l.validateIds(["r1", "made-up"])).toEqual({ valid: ["r1"], rejected: ["made-up"] });
  });
  it("excludes unverified rules and logs why", () => {
    const l = buildLibrary([{ ...base, id: "u1", verified_by: "" }, { ...base, id: "u2", verified_on: "" }, { ...base, id: "u3", verified_on: "yesterday" }]);
    expect(l.listRules()).toHaveLength(0);
    expect(l.getRule("u1")).toBeUndefined();
    expect(l.validateIds(["u1"]).rejected).toEqual(["u1"]);
    expect(l.excluded.map((e) => e.id)).toEqual(["u1", "u2", "u3"]);
  });
  it("excludes rules with no url, long quotes, duplicates or bad shape", () => {
    const long = Array.from({ length: 41 }, () => "w").join(" ");
    const l = buildLibrary([{ ...base, id: "a", url: "" }, { ...base, id: "b", quote: long }, base, base, { nope: 1 }]);
    expect(l.listRules().map((r) => r.id)).toEqual(["r1"]);
    expect(l.excluded.map((e) => e.reason)).toEqual(["url empty", "quote over 40 words", "duplicate id", "invalid shape"]);
  });
});
