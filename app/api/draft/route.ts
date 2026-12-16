import { z } from "zod";
import { callModel } from "@/lib/nexus";
import { draftMessages } from "@/lib/prompts/draft_docs";
import { validateDraftText, type DraftKind } from "@/lib/drafts";
import { json } from "@/lib/api";

export const maxDuration = 60;
const KINDS = ["lender", "fccpc", "ndpc", "contacts"] as const;

/** The request carries only placeholder NAMES and plain-language facts, never the case's names, numbers or dates. */
export async function POST(req: Request) {
  const b = await req.json().catch(() => null);
  const kind = b?.kind as DraftKind;
  if (!KINDS.includes(kind) || typeof b?.allowed !== "object" || !Array.isArray(b?.required) || !Array.isArray(b?.facts)) return json({ ok: false, error: "Bad request." }, 400);
  const allowedDoc: Record<string, string> = Object.fromEntries(Object.entries(b.allowed as Record<string, unknown>).slice(0, 80).map(([k, d]) => [k, String(d).slice(0, 160)]));
  const allowed = new Set(Object.keys(allowedDoc));
  const required: string[] = b.required.slice(0, 20).map(String);
  const facts: string[] = b.facts.slice(0, 20).map((f: unknown) => String(f).slice(0, 200));

  const text = (label: string) => z.string().min(3).superRefine((s, ctx) => {
    if (kind === "contacts" && s.trim().split(/\s+/).length > 130) ctx.addIssue({ code: "custom", message: `${label}: too long, write about 60 words` });
    for (const p of validateDraftText(s, allowed, kind === "contacts" ? [] : required)) ctx.addIssue({ code: "custom", message: `${label}: ${p}` });
  });
  // The subject does not need the required placeholders, only the body does.
  const relaxed = kind === "contacts" ? z.object({ english: text("english"), pidgin: text("pidgin") }) : z.object({
    subject: z.string().min(3).superRefine((s, ctx) => { for (const p of validateDraftText(s, allowed, [])) if (!p.startsWith("text is too short")) ctx.addIssue({ code: "custom", message: `subject: ${p}` }); }),
    body: text("body"),
  });

  const r = await callModel({ purpose: "draft_docs", schema: relaxed as z.ZodType<unknown>, messages: draftMessages(kind, allowedDoc, required, facts) });
  return r.data ? json({ ok: true, data: r.data, log: r.log }) : json({ ok: false, error: "The draft did not pass the checks.", detail: r.error?.slice(0, 300), log: r.log });
}
