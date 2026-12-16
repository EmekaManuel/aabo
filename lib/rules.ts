import { z } from "zod";
import raw from "../rules/rules.json";

export const RuleSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  source: z.string().min(1),
  section: z.string().min(1),
  quote: z.string().min(1),
  url: z.string(),
  applies_when: z.string().min(1),
  verified_by: z.string(),
  verified_on: z.string(),
});
export type Rule = z.infer<typeof RuleSchema>;

export interface Exclusion { id: string; reason: string }

const wordCount = (s: string) => s.trim().split(/\s+/).length;

/** Returns only rules that are complete and verified by a human. Everything else is excluded and logged. */
export function buildLibrary(input: unknown[]) {
  const rules = new Map<string, Rule>();
  const excluded: Exclusion[] = [];
  for (const item of input) {
    const parsed = RuleSchema.safeParse(item);
    if (!parsed.success) {
      excluded.push({ id: String((item as { id?: unknown })?.id ?? "?"), reason: "invalid shape" });
      continue;
    }
    const r = parsed.data;
    let reason: string | null = null;
    if (!r.verified_by.trim()) reason = "verified_by empty";
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(r.verified_on.trim())) reason = "verified_on missing or not YYYY-MM-DD";
    else if (!r.url.trim()) reason = "url empty";
    else if (wordCount(r.quote) > 40) reason = "quote over 40 words";
    else if (rules.has(r.id)) reason = "duplicate id";
    if (reason) excluded.push({ id: r.id, reason });
    else rules.set(r.id, r);
  }
  return {
    excluded,
    /** Throws never; returns undefined for unknown OR unverified ids. */
    getRule: (id: string) => rules.get(id),
    listRules: () => [...rules.values()],
    isKnown: (id: string) => rules.has(id),
    /** Split model-proposed ids into valid and rejected. */
    validateIds(ids: string[]) {
      return { valid: ids.filter((i) => rules.has(i)), rejected: ids.filter((i) => !rules.has(i)) };
    },
  };
}

let active = buildLibrary(raw as unknown[]);
if (active.excluded.length && process.env.NODE_ENV !== "test") {
  console.warn(`[rules] excluded ${active.excluded.length} rule(s):`, active.excluded.map((e) => `${e.id} (${e.reason})`).join(", "));
}
/** Test and measurement scripts only. Refuses to run in production. */
export function setLibraryForTesting(input: unknown[]) {
  if (process.env.NODE_ENV === "production") throw new Error("setLibraryForTesting is not allowed in production");
  active = buildLibrary(input);
}
export const getRule = (id: string) => active.getRule(id);
export const listRules = () => active.listRules();
export const excludedRules = () => active.excluded;
export const validateRuleIds = (ids: string[]) => active.validateIds(ids);
export const isKnownRule = (id: string) => active.isKnown(id);
