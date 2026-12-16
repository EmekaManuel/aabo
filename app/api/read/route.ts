import { callModel } from "@/lib/nexus";
import { ScreenshotReadSchema } from "@/lib/schemas";
import { screenshotReadMessages } from "@/lib/prompts/screenshot_read";
import { isImageDataUrl, json } from "@/lib/api";

export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!isImageDataUrl(body?.image)) return json({ ok: false, error: "Send one PNG, JPEG or WebP image as a data URL under 4 MB." }, 400);
  const r = await callModel({ purpose: "screenshot_read", schema: ScreenshotReadSchema, reasoningEffort: "none", messages: screenshotReadMessages(body.image) });
  return r.data ? json({ ok: true, data: r.data, log: r.log }) : json({ ok: false, error: "Couldn't read this screenshot.", log: r.log }, 200);
}
