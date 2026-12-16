import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { DISCLAIMER } from "@/lib/status";
import { listRules } from "@/lib/rules";

const BAD = /\b(illegal|criminals?|fraudsters?|fraudulent|scammers?|unlawful)\b/i;
function walk(d: string): string[] { return readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; }); }
// User-facing source only. The validators and prompts that FORBID these words are excluded on purpose.
const UI = [...walk("app").filter((f) => f.endsWith(".tsx")), ...walk("components"), ...walk("lib/pdf"), "lib/status.ts", "lib/format.ts", "lib/contacts.ts"];

describe("safety", () => {
  it("no user-facing file calls anyone illegal, criminal or fraudulent", () => {
    for (const f of UI) expect(readFileSync(f, "utf8"), f).not.toMatch(BAD);
  });
  it("the verified rule library has no such wording either", () => {
    for (const r of listRules()) expect(`${r.title} ${r.applies_when}`, r.id).not.toMatch(BAD);
  });
  it("every loaded rule is verified, short-quoted and has an official url", () => {
    for (const r of listRules()) {
      expect(r.verified_by, r.id).toBeTruthy();
      expect(r.verified_on, r.id).toBeTruthy();
      expect(r.quote.split(/\s+/).length, r.id).toBeLessThanOrEqual(40);
      expect(r.url, r.id).toMatch(/^https:\/\//);
    }
  });
  it("the disclaimer is in the app shell (every screen) and the PDF footer", () => {
    expect(readFileSync("components/AppShell.tsx", "utf8")).toContain("DISCLAIMER");
    expect(readFileSync("lib/pdf/data.ts", "utf8")).toContain("DISCLAIMER");
    expect(readFileSync("lib/pdf/EvidencePack.tsx", "utf8")).toContain("d.disclaimer");
    expect(DISCLAIMER).toMatch(/Not legal advice/);
  });
  it("the register wording never says illegal", () => {
    expect(readFileSync("lib/register.ts", "utf8")).not.toMatch(BAD);
  });
});
