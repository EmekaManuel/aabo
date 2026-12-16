import { callModel } from "@/lib/nexus";
import { askSystem, isAskLang } from "@/lib/prompts/ask";
import { TOOL_DEFS } from "@/lib/ask-tools";
import { listRules } from "@/lib/rules";
import { json } from "@/lib/api";

export const maxDuration = 60;
const ROLES = new Set(["user", "assistant", "tool"]);

/** Tool calls run in the browser on the user's own case; this route only relays the conversation to the model. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const msgs = b?.messages;
  if (!Array.isArray(msgs) || msgs.length === 0 || msgs.length > 30 || !msgs.every((m) => m && ROLES.has(m.role)) || JSON.stringify(msgs).length > 60_000) return json({ ok: false, error: "Bad request." }, 400);
  const lang = isAskLang(b?.lang) ? b.lang : "en";
  const rules = listRules().map((r) => ({ id: r.id, title: r.title, applies_when: r.applies_when }));
  const r = await callModel({ purpose: "ask", tools: TOOL_DEFS, messages: [{ role: "system", content: askSystem(rules, lang) }, ...msgs] });
  return r.message ? json({ ok: true, message: r.message, log: r.log }) : json({ ok: false, error: "Couldn't get an answer.", log: r.log });
}
