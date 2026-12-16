import type OpenAI from "openai";

export interface MatchIncident { id: string; categories: string[]; summary: string }
export interface MatchRule { id: string; title: string; applies_when: string }

export const MATCH_SYSTEM = `You help a borrower see which rules from a fixed library MAY apply to what happened. You are not a lawyer and give no legal advice.
Strict rules:
1. Use ONLY rule ids from the RULES list. Never invent a rule, section or number.
2. For each match give the incident ids it relates to, the rule id, and ONE short sentence (at most 30 words) saying why it may apply, written as "may" not "does".
3. The reason must use only facts in the incident summaries. Do not add numbers, names, dates or places that are not in them. Do not cite section numbers.
4. Never call a lender illegal, criminal or fraudulent.
5. If no rule fits an incident, leave it out.
Reply with ONE JSON object: {"matches":[{"incident_ids":[string],"rule_id":string,"reason":string}]}`;

export function matchMessages(incidents: MatchIncident[], rules: MatchRule[]): OpenAI.Chat.ChatCompletionMessageParam[] {
  return [
    { role: "system", content: MATCH_SYSTEM },
    { role: "user", content: `RULES:\n${JSON.stringify(rules)}\n\nINCIDENTS:\n${JSON.stringify(incidents)}` },
  ];
}
