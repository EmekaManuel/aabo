import { callModel } from "@/lib/nexus";
import { TermsSchema } from "@/lib/schemas";
import { termsMessages } from "@/lib/prompts/terms_extract";
import { isImageDataUrl, json } from "@/lib/api";

export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!isImageDataUrl(body?.image)) return json({ ok: false, error: "Send one PNG, JPEG or WebP image as a data URL under 4 MB." }, 400);
  const r = await callModel({ purpose: "terms_extract", schema: TermsSchema, reasoningEffort: "none", messages: termsMessages(body.image) });
  return r.data ? json({ ok: true, data: r.data, log: r.log }) : json({ ok: false, error: "Couldn't read the loan terms.", log: r.log });
}
