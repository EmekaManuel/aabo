import type OpenAI from "openai";
import type { DraftKind } from "../drafts";

const BRIEF: Record<DraftKind, string> = {
  lender: `A complaint from the borrower to the lender, as the FIRST step of the complaints process. Address the lender's complaints team. Say it is a complaint about HOW the loan is being collected and does not claim the borrower owes nothing. Ask them to: stop contacting people in the borrower's contacts; confirm in writing that they have deleted the borrower's contacts data and will not use it; send a statement of the account. Cite the complaint-handling rules and the time limits they set. Ask them to resolve it within those limits.`,
  fccpc: `An escalation from the borrower to the FCCPC Lenders Task Force, written after the lender's time to resolve has passed. State when the borrower first complained to the lender and (as a bracketed note for the writer to complete) what the lender replied. Summarise what happened, the lender's register status if given, the true cost if given, and ask the Commission to look into it. Cite the borrower's right to seek redress.`,
  ndpc: `A complaint from the borrower to the Nigeria Data Protection Commission about the lender's use of personal data, especially people in the borrower's contacts who are not parties to the loan and were messaged about the debt. Cite the right to complain and the lawful-basis and purpose rules. Ask the Commission to investigate.`,
  contacts: `A short, calm, dignified message from the borrower to people in their contacts who may have received messages from a loan app. It says they may have received such messages, that these are part of a harassment campaign the borrower is reporting to the regulator (the FCCPC), asks them to screenshot and send any message they got and not to reply to the lender. Do not name the lender, do not give any figures, do not accuse anyone of a crime. Write TWO versions: plain English and Nigerian Pidgin. Each is about 60 words, at most 5 sentences. Style example: "You may have received messages about me from a loan app. They are part of a harassment campaign that I am reporting to the regulator. Please screenshot any message you got, send it to me, and do not reply to them." Do not apologise for the debt, do not say anything about permission, and give no details of what was sent.`,
};

export function draftMessages(kind: DraftKind, allowed: Record<string, string>, required: string[], facts: string[]): OpenAI.Chat.ChatCompletionMessageParam[] {
  const system = `You draft complaint letters for a Nigerian borrower who is being harassed by a loan app. You are not a lawyer and give no legal advice.
HARD RULES:
1. Write NO digits at all. Every number, date, amount, count, section number and email address must be written ONLY as a placeholder like {{INCIDENT_COUNT}}. A draft with a digit outside a placeholder is rejected. Spell small words out ("two") only when not a fact from the case; otherwise use a placeholder.
2. Use ONLY the placeholders listed under ALLOWED. Use each required placeholder at least once.
3. Cite rules only with the {{CITE:...}} placeholders listed, and only where a rule clearly relates to what you are saying; cite at most four. Quote rules only with {{QUOTE:...}} and put quotation marks around it yourself. Never invent a rule, a section or a quote. Say a rule "may apply" or that the writer "believes" something; do not state legal conclusions.
4. Never call the lender or anyone illegal, criminal, a fraudster or a scammer. Say facts and let the regulator decide.
5. Do not claim the borrower owes nothing and do not help avoid repaying. The complaint is about how the loan is collected.
6. Use only the facts listed under FACTS; do not add facts. Plain, polite, firm English. Keep it to one page.
7. Write the sign-off with {{YOUR_NAME}} (and {{YOUR_PHONE}} if listed). Do not write addresses or dates in headers except through placeholders.
${kind === "contacts" ? 'Reply with ONE JSON object: {"english":string,"pidgin":string}. No placeholders are needed.' : 'Reply with ONE JSON object: {"subject":string,"body":string}. Use \\n for line breaks in the body.'}`;
  const user = `LETTER: ${BRIEF[kind]}

FACTS (you may rely on these only):
${facts.map((f) => `- ${f}`).join("\n") || "- (none)"}

ALLOWED PLACEHOLDERS (write as {{NAME}}):
${Object.entries(allowed).map(([k, d]) => `- ${k}: ${d}`).join("\n")}

REQUIRED: ${required.length ? required.map((r) => `{{${r}}}`).join(", ") : "none"}`;
  return [{ role: "system", content: system }, { role: "user", content: user }];
}
