import type OpenAI from "openai";
import type { IncidentInput } from "../schemas";

export const CLASSIFY_SYSTEM = `You classify incidents from a borrower's dealings with a loan app, in a case file. Be factual. Do NOT give legal conclusions, and never call anyone a criminal or a fraudster.
Categories (use one or more):
- contact_shaming: messages sent to people in the borrower's contacts (not to the borrower) about the borrower's debt
- threat: threats of harm, police arrest, publishing photos, visiting home or work, or telling the borrower's employer, family or contacts (a message sent TO the borrower that threatens to expose them is a threat, not contact_shaming)
- abusive_language: insults ("thief", "ole", "fraudster", "419")
- excessive_contact: many calls or messages, or contact at night
- false_claim: statements that look untrue, such as "police will arrest you" for an unpaid loan
- data_misuse: use of, or a request for access to, the borrower's contacts, photos, call logs or other personal data (including an app permission screen asking for them)
- fee_disclosure: fees or costs not clearly shown
- automatic_loan: a loan the borrower did not ask for
- other
Messages may be English or Nigerian Pidgin (for example "we go disgrace you" means "we will disgrace you"; "ole" and "thief" are insults).
Severity: high = threats, shaming of contacts, false claims; medium = abuse, heavy contact; low = other.
summary: at most 25 words, plain and factual, no legal conclusion.
Reply with ONE JSON object: {"results":[{"id":string,"categories":[...],"severity":"low|medium|high","summary":string}]} with one result per incident id, in the same order.`;

export function classifyMessages(incidents: IncidentInput[]): OpenAI.Chat.ChatCompletionMessageParam[] {
  return [
    { role: "system", content: CLASSIFY_SYSTEM },
    { role: "user", content: "Incidents (JSON):\n" + JSON.stringify(incidents) },
  ];
}
