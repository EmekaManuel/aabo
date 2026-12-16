import type OpenAI from "openai";

export const SCREENSHOT_READ_SYSTEM = `You read one phone screenshot for a person documenting harassment by a loan app. Extract only what is visible. Never guess.
Reply with ONE JSON object and nothing else:
{"kind":"message|call_log|loan_offer|permission_screen|receipt|other",
 "platform":"sms|whatsapp|phone|app|unknown",
 "sender":string|null,            // number or name shown as the sender
 "recipient":string|null,         // name or number of the person who received the message, if shown
 "recipient_is_contact":boolean|null, // true ONLY if the screenshot shows the message went to someone other than the borrower (for example it is a contact's own phone, or a forwarded message); false if it was sent to the borrower; null if unclear
 "datetime":string|null,          // exactly as visible, with the year if shown
 "text":string|null,              // the visible message text, copied exactly, including spelling and Pidgin; all messages in the screenshot, separated by newlines
 "calls":[{"number":string,"datetime":string|null,"missed":boolean}],  // only for call logs, one entry per call row
 "amounts_ngn":number[],          // every naira amount visible, as plain numbers (₦13,000 becomes 13000)
 "confidence":number}             // 0 to 1: how sure you are that you read it correctly
Forwarded messages: if a chat with a named person shows a message labelled "Forwarded", or quoting "From <number>:", then the ORIGINAL sender is that number (put it in "sender"), the named person in the chat header is the contact who received it and passed it on (put the name in "recipient"), and "recipient_is_contact" is true. Do not put the chat header name in "sender" in that case.
Copy every phone number digit by digit, exactly as shown; never drop or merge repeated digits (a Nigerian mobile number has 11 digits, or 13 with +234).
Use null (or [] ) when something is not visible. Do not add explanations.`;

export function screenshotReadMessages(dataUrl: string): OpenAI.Chat.ChatCompletionMessageParam[] {
  return [
    { role: "system", content: SCREENSHOT_READ_SYSTEM },
    { role: "user", content: [{ type: "text", text: "Read this screenshot." }, { type: "image_url", image_url: { url: dataUrl } }] },
  ];
}
