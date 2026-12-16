import type { CallLogEntry } from "./nexus";

export const MAX_IMAGE_CHARS = 4_000_000;
export type ApiOk<T> = { ok: true; data: T; log: CallLogEntry; dropped?: unknown[] };
export type ApiErr = { ok: false; error: string; log?: CallLogEntry };

export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
export function isImageDataUrl(s: unknown): s is string {
  return typeof s === "string" && /^data:image\/(png|jpe?g|webp);base64,/.test(s) && s.length < MAX_IMAGE_CHARS;
}
// Never log request content. Only purpose, model, timings and sizes are ever logged (see lib/nexus.ts).
