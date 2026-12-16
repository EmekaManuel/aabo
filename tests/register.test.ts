import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { checkRegister, humanDate, normaliseName, parseCsv, parseRegister, type RegisterRow } from "../lib/register";

const D = "2026-12-16";
const row = (company: string, apps: string[], status: RegisterRow["status"] = "full"): RegisterRow => ({ company, apps, status, source_url: "u", snapshot_date: D });
const rows = [
  row("CREDITCLAN TECH LIMITED", ["CLAN APP"]),
  row("ACETECH FINANCE LIMITED", ["KASHOUT", "FLASHCREDIT"]),
  row("ZIPPY CAPITAL LIMITED", ["ZIPPY APP"], "conditional"),
  row("CARBON MICROFINANCE BANK LIMITED", ["CARBON APP"]),
  row("", ["CASHLAWN APP"], "watchlist"),
  row("", ["OLD LOANS APP"], "delisted"),
  row("PALMPAY LIMITED", [], "waiver_cbn"),
];

describe("name normalisation", () => {
  it("strips noise words and punctuation", () => {
    expect(normaliseName("Creditclan Tech Limited.")).toBe("creditclan tech");
    expect(normaliseName("Foo Technologies Nigeria Ltd")).toBe("foo");
    expect(normaliseName("Clan App", true)).toBe("clan");
    expect(normaliseName("Foo (sample)")).toBe("foo");
  });
});

describe("register matching", () => {
  it("1 exact company", () => expect(checkRegister(rows, { company: "Acetech Finance Limited" }).kind).toBe("listed"));
  it("2 company without suffix", () => expect(checkRegister(rows, { company: "Acetech Finance" }).kind).toBe("listed"));
  it("3 app name exact", () => expect(checkRegister(rows, { app: "Kashout" }).kind).toBe("listed"));
  it("4 app with 'app' suffix", () => expect(checkRegister(rows, { app: "Clan App" }).kind).toBe("listed"));
  it("5 app case/punctuation", () => expect(checkRegister(rows, { app: "FLASH-CREDIT!" }).kind).toBe("listed"));
  it("6 brand vs company: app given, company unknown", () => {
    const r = checkRegister(rows, { app: "Zippy", company: "Unknown Co" });
    expect(r.kind).toBe("listed");
    if (r.kind === "listed") expect(r.approval).toBe("conditional");
  });
  it("7 small typo still listed", () => expect(checkRegister(rows, { company: "Creditclann Tech" }).kind).toBe("listed"));
  it("8 bigger typo is only a possible match", () => {
    const r = checkRegister(rows, { app: "Kashot" });
    expect(r.kind).toBe("possible");
    expect(r.message).toMatch(/^Possible match: KASHOUT, confirm/);
  });
  it("9 not present", () => {
    const r = checkRegister(rows, { app: "Totally Different", company: "Nobody Ltd" });
    expect(r.kind).toBe("not_found");
    expect(r.message).toBe("Not found on the FCCPC register as of 16 Dec 2026. The FCCPC advises caution with lenders not on its current list.");
  });
  it("10 empty query is not found", () => expect(checkRegister(rows, {}).kind).toBe("not_found"));
  it("11 listed wording", () =>
    expect(checkRegister(rows, { company: "Carbon Microfinance Bank" }).message).toBe("Listed on the FCCPC register (full approval) as of 16 Dec 2026"));
  it("12 watchlist app is reported factually, not as listed", () => {
    const r = checkRegister(rows, { app: "Cashlawn" });
    expect(r.kind).toBe("other_list");
    expect(r.message).not.toMatch(/illegal|criminal|fraud/i);
  });
  it("13 delisted app", () => expect(checkRegister(rows, { app: "Old Loans" }).kind).toBe("other_list"));
  it("14 CBN waiver company", () => {
    const r = checkRegister(rows, { company: "Palmpay" });
    expect(r.kind).toBe("other_list");
  });
  it("15 approved entry wins a tie against a watchlist entry", () => {
    const r = checkRegister([row("", ["SAME APP"], "watchlist"), row("X LTD", ["SAME APP"])], { app: "Same App" });
    expect(r.kind).toBe("listed");
  });
  it("16 never says illegal or criminal", () => {
    for (const q of [{ app: "Nope" }, { app: "Cashlawn" }, { app: "Kashot" }]) expect(checkRegister(rows, q).message).not.toMatch(/illegal|criminal/i);
  });
});

describe("humanDate", () => {
  it("formats ISO dates and leaves other text alone", () => {
    expect(humanDate("2026-12-16")).toBe("16 Dec 2026");
    expect(humanDate("2026-01-05")).toBe("5 Jan 2026");
    expect(humanDate("unknown date")).toBe("unknown date");
  });
});

describe("csv + real snapshot", () => {
  it("parses quoted fields", () => {
    expect(parseCsv('a,b\n"x, y","he said ""hi"""\n')).toEqual([["a", "b"], ["x, y", 'he said "hi"']]);
  });
  it("loads data/register.csv and finds a known approved company", () => {
    const all = parseRegister(readFileSync("data/register.csv", "utf8"));
    expect(all.length).toBeGreaterThan(700);
    expect(checkRegister(all, { company: "Creditclan Tech Limited" }).kind).toBe("listed");
    expect(checkRegister(all, { app: "Zzqx Not A Lender" }).kind).toBe("not_found");
  });
});
