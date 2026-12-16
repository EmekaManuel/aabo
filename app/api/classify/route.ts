import { callModel } from "@/lib/nexus";
import { ClassifySchema, type IncidentInput } from "@/lib/schemas";
import { classifyMessages } from "@/lib/prompts/incident_classify";
import { json } from "@/lib/api";

export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const incidents: IncidentInput[] | undefined = body?.incidents;
  if (!Array.isArray(incidents) || incidents.length === 0 || incidents.length > 15) return json({ ok: false, error: "Send 1 to 15 incidents." }, 400);
  const clipped = incidents.map((i) => ({ ...i, text: String(i.text ?? "").slice(0, 1500) }));
  const r = await callModel({ purpose: "incident_classify", schema: ClassifySchema, reasoningEffort: "none", messages: classifyMessages(clipped) });
  if (!r.data) return json({ ok: false, error: "Couldn't classify these incidents.", log: r.log });
  const ids = new Set(clipped.map((i) => i.id));
  const results = r.data.results.filter((x) => ids.has(x.id));
  const missing = clipped.map((i) => i.id).filter((id) => !results.some((x) => x.id === id));
  return json({ ok: true, data: { results, missing }, log: r.log });
}
