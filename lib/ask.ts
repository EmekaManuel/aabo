import { z } from "zod";
import type OpenAI from "openai";
import { runTool, type AskContext } from "./ask-tools";
import { OWE_LINE } from "./status";
import type { CallLogEntry } from "./nexus";
import type { AskLang } from "./prompts/ask";

export const NO_RULE_ANSWER = "I don't have a rule for that. A lawyer or the Legal Aid Council can advise you.";
export const AskAnswerSchema = z.object({
  answer: z.string().default(""),
  /** The same answer in English, so code can check an answer written in Pidgin, Yoruba, Igbo or Hausa. */
  answer_en: z.string().default(""),
  language: z.string().default("English"),
  cited_rules: z.array(z.string()).default([]),
  case_facts: z.array(z.string()).default([]),
  no_rule: z.boolean().default(false),
});
export interface AskResult { answer: string; answerEn: string; language: string; rules: string[]; facts: string[]; noRule: boolean; toolsUsed: string[]; guard?: string }

const FORBIDDEN = /\b(illegal|criminal|fraudster|unlawful|scam|scammer)\b/i;
/** Labels for the lender in Nigerian languages that we also refuse (fraud, criminal, scam). The English check on answer_en is the main guard. */
const FORBIDDEN_LOCAL = /(jìbìtì|jibiti|ọ̀daràn|odaran|damfara|wayo wayo|419)/i;
const AVOID_PAYING = /\b(no wan pay|no go pay|make i no pay|not pay|never pay|won'?t pay|don'?t pay|dont pay|stop paying|refuse to pay|avoid (paying|repay)|escape|ignore (the|this|them)|skip (the )?(payment|repay)|keep the (loan )?money|write off|delete the debt|cancel the debt)\b/i;
const numTokens = (s: string) => (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => n.replace(/,/g, "").replace(/\.$/, ""));

/** Code checks on the model's final answer. Returns problems; empty means acceptable. */
export function checkAnswer(a: z.infer<typeof AskAnswerSchema>, isKnownRule: (id: string) => boolean, evidence: string, lang: AskLang = "en"): string[] {
  const problems: string[] = [];
  const bad = a.cited_rules.filter((id) => !isKnownRule(id));
  if (bad.length) problems.push(`these rule ids are not in the library: ${bad.join(", ")}`);
  if (FORBIDDEN.test(a.answer) || FORBIDDEN.test(a.answer_en) || FORBIDDEN_LOCAL.test(a.answer)) problems.push("the answer uses forbidden wording about the lender");
  if (lang !== "en" && !a.no_rule && a.answer.trim() && !a.answer_en.trim()) problems.push("answer_en (the same answer in English) is missing");
  const known = new Set(numTokens(evidence));
  const extra = [...numTokens(a.answer), ...numTokens(a.answer_en)].find((n) => !known.has(n));
  if (extra) problems.push(`the answer contains the number ${extra}, which did not come from a tool result or the question`);
  if (!a.no_rule && !a.cited_rules.length && !a.case_facts.length) problems.push("a case answer must cite at least one rule id or case fact");
  return problems;
}

/** Final shaping that code guarantees, whatever the model wrote. */
export function finalise(question: string, a: z.infer<typeof AskAnswerSchema>, toolsUsed: string[], guard?: string): AskResult {
  if (a.no_rule || !a.answer.trim()) return { answer: NO_RULE_ANSWER, answerEn: NO_RULE_ANSWER, language: "English", rules: [], facts: [], noRule: true, toolsUsed, guard };
  let answer = a.answer.trim();
  let answerEn = (a.answer_en || a.answer).trim();
  if (AVOID_PAYING.test(question) && !/may still owe/i.test(answerEn)) { answer = `${OWE_LINE} ${answer}`; answerEn = `${OWE_LINE} ${answerEn}`; }
  return { answer, answerEn, language: a.language || "English", rules: [...new Set(a.cited_rules)], facts: a.case_facts.slice(0, 6), noRule: false, toolsUsed, guard };
}

type Post = (path: string, body: unknown) => Promise<any>;

export async function askQuestion(question: string, ctx: AskContext, post: Post, onLog?: (l: CallLogEntry) => void, lang: AskLang = "en", maxSteps = 6): Promise<AskResult> {
  const known = (id: string) => ctx.rules.some((r) => r.id === id);
  const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [{ role: "user", content: question }];
  const toolsUsed: string[] = [];
  let evidence = question;
  let retried = false;

  for (let step = 0; step < maxSteps; step++) {
    const r = await post("/api/ask", { messages, lang });
    if (r?.log) onLog?.(r.log);
    if (!r?.ok || !r.message) return { ...finalise(question, { ...AskAnswerSchema.parse({}), no_rule: true }, toolsUsed, "model call failed"), guard: "model call failed" };
    const msg = r.message as OpenAI.Chat.ChatCompletionMessage;

    if (msg.tool_calls?.length) {
      messages.push({ role: "assistant", content: msg.content ?? "", tool_calls: msg.tool_calls });
      for (const tc of msg.tool_calls) {
        if (tc.type !== "function") continue;
        let args: Record<string, unknown> = {};
        try { args = JSON.parse(tc.function.arguments || "{}"); } catch { /* ignore bad arguments */ }
        toolsUsed.push(tc.function.name);
        const out = JSON.stringify(runTool(tc.function.name, args, ctx));
        evidence += " " + out;
        messages.push({ role: "tool", tool_call_id: tc.id, content: out });
      }
      continue;
    }

    let parsed: z.infer<typeof AskAnswerSchema> | null = null;
    let problem = "";
    try {
      const raw = (msg.content ?? "").replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
      parsed = AskAnswerSchema.parse(JSON.parse(raw));
      const problems = checkAnswer(parsed, known, evidence, lang);
      if (problems.length) problem = problems.join("; ");
    } catch (e) { problem = "the reply was not valid JSON in the required shape"; }

    if (!problem && parsed) return finalise(question, parsed, toolsUsed);
    if (retried) return finalise(question, { ...AskAnswerSchema.parse({}), no_rule: true }, toolsUsed, problem);
    retried = true;
    messages.push({ role: "assistant", content: msg.content ?? "" });
    messages.push({ role: "user", content: `Your reply was rejected: ${problem}. Reply again with ONE valid JSON object. Use only rule ids from the library and numbers from tool results.${lang !== "en" ? " Include answer_en." : ""}` });
  }
  return finalise(question, { ...AskAnswerSchema.parse({}), no_rule: true }, toolsUsed, "too many steps");
}
