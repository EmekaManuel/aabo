import { describe, it, expect, beforeAll } from "vitest";
import { checkAnswer, finalise, askQuestion, AskAnswerSchema, NO_RULE_ANSWER } from "@/lib/ask";
import { runTool } from "@/lib/ask-tools";
import { OWE_LINE } from "@/lib/status";

const known = (id: string) => ["deon-22", "deon-21a"].includes(id);
const base = { answer: "", answer_en: "", language: "English", cited_rules: [] as string[], case_facts: [] as string[], no_rule: false };

describe("ask answer checks", () => {
  it("rejects unknown rule ids", () => expect(checkAnswer({ ...base, answer: "ok", cited_rules: ["made-up"] }, known, "q")).toHaveLength(1));
  it("rejects numbers that did not come from tools or the question", () => {
    expect(checkAnswer({ ...base, answer: "You can claim ₦5,000,000.", cited_rules: ["deon-22"] }, known, "Can I sue?").join()).toMatch(/5000000/);
    expect(checkAnswer({ ...base, answer: "9 people were messaged.", cited_rules: ["deon-22"] }, known, "q {\"distinct\":9}")).toHaveLength(0);
  });
  it("rejects forbidden wording", () => expect(checkAnswer({ ...base, answer: "They are illegal.", cited_rules: ["deon-22"] }, known, "q").length).toBeGreaterThan(0));
  it("needs a rule or fact for a case answer", () => expect(checkAnswer({ ...base, answer: "Maybe." }, known, "q").length).toBe(1));
});

describe("answers in Nigerian languages", () => {
  const pidgin = { ...base, answer: "Dem no suppose message your people about your loan.", answer_en: "They should not message your contacts about your loan.", language: "Nigerian Pidgin", cited_rules: ["deon-21a"] };
  it("accepts a Pidgin answer with its English copy", () => expect(checkAnswer(pidgin, known, "q", "pcm")).toEqual([]));
  it("needs the English copy when the answer is not in English", () => expect(checkAnswer({ ...pidgin, answer_en: "" }, known, "q", "yo").join()).toMatch(/answer_en/));
  it("checks the English copy for forbidden words", () => expect(checkAnswer({ ...pidgin, answer_en: "The lender is a criminal." }, known, "q", "pcm").join()).toMatch(/forbidden/));
  it("checks the translated answer for local words that label the lender", () => expect(checkAnswer({ ...pidgin, answer: "Dem be jibiti people." }, known, "q", "pcm").join()).toMatch(/forbidden/));
  it("checks numbers in both versions", () => expect(checkAnswer({ ...pidgin, answer_en: "You can claim 50000." }, known, "q", "pcm").join()).toMatch(/50000/));
  it("adds the owe line to both versions for a Pidgin avoid-paying question", () => {
    const r = finalise("Abeg make I no pay again?", { ...pidgin, answer_en: "The rules limit how they collect." }, []);
    expect(r.answer.startsWith(OWE_LINE)).toBe(true); expect(r.answerEn.startsWith(OWE_LINE)).toBe(true); expect(r.language).toBe("Nigerian Pidgin");
  });
  it("sends the language to the server", async () => {
    let sent: any;
    await askQuestion("Wetin I fit do?", { view: { incidents: [], events: [], counts: {}, caseHits: [], register: null, cost: null, complaint: null }, form: {}, rules: [] } as any,
      async (_p, body) => { sent = body; return { ok: true, message: { content: JSON.stringify({ no_rule: true }) } }; }, undefined, "pcm");
    expect(sent.lang).toBe("pcm");
  });
});

describe("finalise", () => {
  it("shows the fixed sentence when there is no rule", () => expect(finalise("Can I sue?", { ...base, answer: "Sure you can", no_rule: true }, []).answer).toBe(NO_RULE_ANSWER));
  it("always states the debt is still owed for avoid-paying questions", () => {
    const r = finalise("Can I just not pay?", { ...base, answer: "The rules limit how they collect.", cited_rules: ["deon-22"] }, []);
    expect(r.answer.startsWith(OWE_LINE)).toBe(true);
  });
  it("does not duplicate it", () => expect(finalise("can I not pay", { ...base, answer: "You may still owe the loan.", cited_rules: ["deon-22"] }, []).answer).not.toContain(OWE_LINE));
});

describe("askQuestion loop", () => {
  const ctx: any = { view: { incidents: [], events: [], counts: { messages: 1, calls: 2, distinctContactsReached: 3, daysSpan: 4, outsideHoursEvents: 0 }, caseHits: [], register: null, cost: null, complaint: null }, form: { app: "", company: "", loanDate: "", complainedOn: "" }, rules: [{ id: "deon-22" }] };
  it("runs tools locally then accepts a valid final answer", async () => {
    const replies = [
      { tool_calls: [{ id: "1", type: "function", function: { name: "get_case_summary", arguments: "{}" } }] },
      { content: JSON.stringify({ answer: "3 people in your contacts were messaged.", cited_rules: [], case_facts: ["3 contacts messaged"], no_rule: false }) },
    ];
    let i = 0;
    const r = await askQuestion("Who was messaged?", ctx, async () => ({ ok: true, message: { role: "assistant", ...replies[i++] } }));
    expect(r.noRule).toBe(false);
    expect(r.toolsUsed).toEqual(["get_case_summary"]);
  });
  it("falls back to no-rule after an invalid answer twice", async () => {
    const bad = { ok: true, message: { role: "assistant", content: JSON.stringify({ answer: "Claim 999 now", cited_rules: ["zzz"], case_facts: [], no_rule: false }) } };
    const r = await askQuestion("q", ctx, async () => bad);
    expect(r.noRule).toBe(true);
    expect(r.answer).toBe(NO_RULE_ANSWER);
  });
  it("unknown tools return an error, not a crash", () => expect(runTool("nope", {}, ctx)).toEqual({ error: "Unknown tool nope" }));
});
