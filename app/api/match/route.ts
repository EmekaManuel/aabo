import { callModel } from "@/lib/nexus";
import { RuleMatchSchema } from "@/lib/schemas";
import { matchMessages, type MatchIncident } from "@/lib/prompts/rule_match";
import { validateMatches } from "@/lib/validate";
import { isKnownRule, listRules } from "@/lib/rules";
import { json } from "@/lib/api";

export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const incidents: MatchIncident[] | undefined = body?.incidents;
  if (!Array.isArray(incidents) || incidents.length === 0 || incidents.length > 80) return json({ ok: false, error: "Send 1 to 80 incidents." }, 400);
  const rules = listRules().map((r) => ({ id: r.id, title: r.title, applies_when: r.applies_when }));
  if (!rules.length) return json({ ok: true, data: { matches: [], dropped: [], note: "No verified rules are loaded." }, log: null });
  const r = await callModel({ purpose: "rule_match", schema: RuleMatchSchema, reasoningEffort: "none", messages: matchMessages(incidents, rules) });
  if (!r.data) return json({ ok: false, error: "Couldn't match rules.", log: r.log });
  const { kept, dropped } = validateMatches(r.data.matches, incidents, rules, isKnownRule);
  if (dropped.length) console.warn(`[match] dropped ${dropped.length} model match(es):`, dropped.map((d) => d.why).join("; "));
  return json({ ok: true, data: { matches: kept, dropped: dropped.map((d) => ({ rule_id: d.match.rule_id, why: d.why })) }, log: r.log });
}
