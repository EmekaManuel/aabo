import type OpenAI from "openai";

export const TERMS_SYSTEM = `You read a loan offer or loan agreement screenshot. Extract only what is visible; use null or [] if not shown. Amounts are naira, as plain numbers.
Reply with ONE JSON object:
{"amount_applied":number|null,      // the amount the borrower asked for
 "amount_received":number|null,     // the amount actually paid out after upfront fees; if only shown as "disbursed" or "you will receive", use that
 "total_repayable":number|null,     // the total to pay back
 "instalments":number[],            // each instalment amount, if repayment is in parts
 "due_dates":string[],              // each due date exactly as shown
 "fees_shown":[{"label":string,"amount":number|null}],
 "late_fees_seen":string|null,      // any late fee or penalty text, exactly as shown
 "confidence":number}               // 0 to 1`;

export function termsMessages(dataUrl: string): OpenAI.Chat.ChatCompletionMessageParam[] {
  return [
    { role: "system", content: TERMS_SYSTEM },
    { role: "user", content: [{ type: "text", text: "Extract the loan terms." }, { type: "image_url", image_url: { url: dataUrl } }] },
  ];
}
