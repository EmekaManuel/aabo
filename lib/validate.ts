import type { RuleMatch } from "./schemas";
import type { MatchIncident, MatchRule } from "./prompts/rule_match";

export interface Dropped { match: RuleMatch; why: string }

const ALLOWED_WORDS = new Set(["nigeria", "nigerian", "fccpc", "deon", "ndpa", "ndpc", "regulations", "guidelines", "act", "commission", "constitution", "pidgin", "english", "lender", "borrower"]);
const numTokens = (s: string) => (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, "").replace(/\.$/, ""));
/** Capitalised words that are not the first word of a sentence. */
function nameTokens(s: string): string[] {
  const out: string[] = [];
  const re = /(^|[.!?]\s+)|\b([A-Z][A-Za-z'’]{2,})\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m[1] !== undefined) { re.lastIndex = m.index + m[0].length; const w = /^[A-Z][A-Za-z']*/.exec(s.slice(re.lastIndex)); if (w) re.lastIndex += w[0].length; continue; }
    out.push(m[2].toLowerCase().replace(/['’]s$/, ""));
  }
  return out;
}

/** Code validation (step 6): known verified rule ids only, known incident ids only, and no new facts in the reason. */
export function validateMatches(
  matches: RuleMatch[],
  incidents: MatchIncident[],
  rules: MatchRule[],
  isKnownRule: (id: string) => boolean,
): { kept: RuleMatch[]; dropped: Dropped[] } {
  const known = new Set(incidents.map((i) => i.id));
  const ruleById = new Map(rules.map((r) => [r.id, r]));
  const corpus = [...incidents.map((i) => `${i.summary} ${i.categories.join(" ")}`), ...rules.map((r) => `${r.title} ${r.applies_when}`)].join(" ");
  const nums = new Set(numTokens(corpus));
  const words = new Set([...corpus.toLowerCase().split(/[^\p{L}\p{N}]+/u), ...ALLOWED_WORDS]);
  const kept: RuleMatch[] = [], dropped: Dropped[] = [];
  for (const m of matches) {
    if (!isKnownRule(m.rule_id) || !ruleById.has(m.rule_id)) { dropped.push({ match: m, why: "unknown or unverified rule id" }); continue; }
    const ids = [...new Set(m.incident_ids)].filter((i) => known.has(i));
    if (!ids.length) { dropped.push({ match: m, why: "no known incident id" }); continue; }
    const badNum = numTokens(m.reason).find((n) => !nums.has(n));
    if (badNum) { dropped.push({ match: m, why: `number not in inputs: ${badNum}` }); continue; }
    const badName = nameTokens(m.reason).find((w) => !words.has(w));
    if (badName) { dropped.push({ match: m, why: `name not in inputs: ${badName}` }); continue; }
    if (/\b(illegal|criminal|fraudster|unlawful)\b/i.test(m.reason)) { dropped.push({ match: m, why: "forbidden wording" }); continue; }
    kept.push({ ...m, incident_ids: ids });
  }
  return { kept, dropped };
}
