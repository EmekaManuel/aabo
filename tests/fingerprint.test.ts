import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { createElement } from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { setLibraryForTesting, listRules } from "@/lib/rules";
import { EvidencePack, registerFonts } from "@/lib/pdf/EvidencePack";
import { buildPackData } from "@/lib/pdf/data";
import { sha256HexOf, packFingerprint, packKeywords, readPackKeywords, verifyAgainst } from "@/lib/fingerprint";

const h = (s: string) => createHash("sha256").update(s).digest("hex");
const A = h("a"), B = h("b"), C = h("c");

describe("evidence pack fingerprint", () => {
  it("matches the standard SHA-256 and the documented recipe", async () => {
    expect(await sha256HexOf("abc")).toBe(h("abc"));
    expect(await packFingerprint([A, B])).toBe(h([A, B].sort().join("\n")));
  });

  it("ignores order, case and repeats, and rejects an empty list", async () => {
    expect(await packFingerprint([B, A.toUpperCase(), A])).toBe(await packFingerprint([A, B]));
    await expect(packFingerprint(["not-a-hash"])).rejects.toThrow();
  });

  it("round-trips through the PDF keywords text", async () => {
    const fp = await packFingerprint([A, B]);
    const got = readPackKeywords(`junk /Keywords (${packKeywords(fp, [B, A])}) junk`);
    expect(got).toEqual({ fingerprint: fp, files: [A, B].sort() });
    expect(readPackKeywords("a PDF with no seal")).toBeNull();
  });

  it("says which dropped files match, which don't and which weren't dropped", async () => {
    const pack = { fingerprint: await packFingerprint([A, B]), files: [A, B] };
    expect(await verifyAgainst(pack, [A, B])).toEqual({ fingerprintOk: true, matched: [A, B].sort(), unknown: [], missing: [] });
    const r = await verifyAgainst(pack, [A, C]);
    expect(r.matched).toEqual([A]); expect(r.unknown).toEqual([C]); expect(r.missing).toEqual([B]);
  });

  it("notices when someone edits the file list inside the PDF", async () => {
    const pack = { fingerprint: await packFingerprint([A, B]), files: [A, C] };
    expect((await verifyAgainst(pack, [A, C])).fingerprintOk).toBe(false);
  });

  it("a real evidence pack PDF carries the seal and it reads back", async () => {
    setLibraryForTesting(JSON.parse(readFileSync("rules/rules.json", "utf8")));
    registerFonts("public/fonts");
    const files = readdirSync("public/sample-case").filter((f) => f.endsWith(".png")).slice(0, 2);
    const shots = files.map((f, i) => { const b = readFileSync("public/sample-case/" + f); return { id: `img-${i}`, name: f, dataUrl: "data:image/png;base64," + b.toString("base64"), hash: createHash("sha256").update(b).digest("hex"), status: "ok" as const, readAt: new Date().toISOString() }; });
    const hashes = shots.map((s) => s.hash);
    const fp = await packFingerprint(hashes);
    const view: any = { events: [], counts: { messages: 0, calls: 0, distinctContactsReached: 0, outsideHoursEvents: 0, daysSpan: 0 }, incidents: [], cost: null, caseHits: [], register: null, complaint: null };
    const d = buildPackData({ shots, form: { app: "Kobo Bridge (sample)", company: "" }, maskContacts: true, feesShown: null } as any, view, new Date(), { fingerprint: fp, keywords: packKeywords(fp, hashes), verifyUrl: "https://example.test/verify", fileCount: 2 });
    const pdf = await renderToBuffer(createElement(EvidencePack, { d }) as any);
    const seal = readPackKeywords(pdf.toString("latin1"))!;
    expect(seal.fingerprint).toBe(fp);
    expect((await verifyAgainst(seal, hashes)).matched).toHaveLength(2);
    expect(listRules().length).toBeGreaterThan(0);
  }, 30_000);
});
