import { allowedFor, buildValues, factsFor, fill, REQUIRED, templateDraft, CONTACTS_FALLBACK, validateDraftText, type ContactsDraft, type Draft, type DraftContext, type DraftKind } from "./drafts";
import type { CallLogEntry } from "./nexus";
import { fmtDate } from "./format";

type Post = (path: string, body: unknown) => Promise<any>;
export interface DraftOut { draft: Draft | ContactsDraft; source: "model" | "template" }

/** Asks the model for a draft with placeholders, fills them with code-computed values, falls back to a plain template. */
export async function generateDraft(kind: DraftKind, ctx: DraftContext, matchedRuleIds: string[], post: Post, onLog?: (l: CallLogEntry) => void): Promise<DraftOut> {
  const values = buildValues(ctx);
  const c = ctx.view.complaint;
  if (c) { values.COMPLAINT_DATE = fmtDate(c.complaintAt); values.ESCALATION_DATE = fmtDate(c.earliestEscalation.conservative); }
  if (ctx.view.register) values.REGISTER_STATEMENT = ctx.view.register.message;
  const ids = new Set(ctx.rules.map((r) => r.id));
  const allowed = allowedFor(kind, values, ctx.rules, matchedRuleIds);
  const required = REQUIRED[kind](ids).filter((k) => k in values);
  try {
    const r = await post("/api/draft", { kind, allowed, required, facts: factsFor(ctx.view) });
    if (r?.log) onLog?.(r.log);
    if (r?.ok) {
      const allowedSet = new Set(Object.keys(allowed));
      const d = r.data;
      const parts: string[] = kind === "contacts" ? [d.english, d.pidgin] : [d.subject, d.body];
      // The server already validated; check again here because the browser is what shows it to the user.
      if (parts.every((p, i) => typeof p === "string" && validateDraftText(p, allowedSet, kind === "contacts" || i === 0 ? [] : required).length === 0)) {
        return { source: "model", draft: kind === "contacts" ? { english: fill(d.english, values), pidgin: fill(d.pidgin, values) } : { subject: fill(d.subject, values), body: fill(d.body, values) } };
      }
    }
  } catch { /* fall through to template */ }
  if (kind === "contacts") return { source: "template", draft: CONTACTS_FALLBACK };
  const t = templateDraft(kind, values);
  return { source: "template", draft: { subject: t.subject, body: t.body } };
}
