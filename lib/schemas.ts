import { z } from "zod";

const truncWords = (n: number) => (s: string) => { const w = s.trim().split(/\s+/); return w.length <= n ? s.trim() : w.slice(0, n).join(" "); };

export const ScreenshotReadSchema = z.object({
  kind: z.enum(["message", "call_log", "loan_offer", "permission_screen", "receipt", "other"]),
  platform: z.enum(["sms", "whatsapp", "phone", "app", "unknown"]).default("unknown"),
  sender: z.string().nullable().default(null),
  recipient: z.string().nullable().default(null),
  recipient_is_contact: z.boolean().nullable().default(null),
  datetime: z.string().nullable().default(null),
  text: z.string().nullable().default(null),
  calls: z.array(z.object({ number: z.string(), datetime: z.string().nullable().default(null), missed: z.boolean().default(false) })).default([]),
  amounts_ngn: z.array(z.number()).default([]),
  confidence: z.number().min(0).max(1).default(0.5),
});
export type ScreenshotRead = z.infer<typeof ScreenshotReadSchema>;

export const CATEGORIES = ["contact_shaming", "threat", "abusive_language", "excessive_contact", "false_claim", "data_misuse", "fee_disclosure", "automatic_loan", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const ClassifyItemSchema = z.object({
  id: z.string(),
  categories: z.array(z.enum(CATEGORIES)).min(1),
  severity: z.enum(["low", "medium", "high"]),
  summary: z.string().min(1).transform(truncWords(25)),
});
export const ClassifySchema = z.object({ results: z.array(ClassifyItemSchema) });
export type ClassifyItem = z.infer<typeof ClassifyItemSchema>;

export const RuleMatchSchema = z.object({
  matches: z.array(z.object({ incident_ids: z.array(z.string()).min(1), rule_id: z.string(), reason: z.string() })),
});
export type RuleMatch = z.infer<typeof RuleMatchSchema>["matches"][number];

const money = z.number().nonnegative().nullable().default(null);
export const TermsSchema = z.object({
  amount_applied: money,
  amount_received: money,
  total_repayable: money,
  instalments: z.array(z.number().positive()).default([]),
  due_dates: z.array(z.string()).default([]),
  fees_shown: z.array(z.object({ label: z.string(), amount: z.number().nullable().default(null) })).default([]),
  late_fees_seen: z.string().nullable().default(null),
  confidence: z.number().min(0).max(1).default(0.5),
});
export type Terms = z.infer<typeof TermsSchema>;

/** One incident as sent to classify and rule_match. */
export interface IncidentInput { id: string; type: "message" | "call_group" | "permission_screen"; sender: string | null; at: string | null; to_contact: boolean | null; text: string }
