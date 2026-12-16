import { describe, it, expect } from "vitest";
import { buildTimeline, computeCounts, parseWallTime, type Reading } from "../lib/timeline";

let n = 0;
const msg = (o: Partial<Reading>): Reading => ({ id: `s${++n}`, hash: `h${n}`, kind: "message", sender: "0803 555 0142", recipient: null, recipient_is_contact: true, datetime: null, text: "x", calls: [], amounts_ngn: [], confidence: 1, ...o });

describe("parseWallTime", () => {
  it("parses common shapes", () => {
    expect(parseWallTime("12 Dec 2026, 9:41 PM")).toBe("2026-12-12T21:41");
    expect(parseWallTime("2026-12-13T10:15:00")).toBe("2026-12-13T10:15");
    expect(parseWallTime("13/12/2026 08:05")).toBe("2026-12-13T08:05");
    expect(parseWallTime("12 December 2026 12:05 AM")).toBe("2026-12-12T00:05");
    expect(parseWallTime("12 Dec 2026")).toBe("2026-12-12");
  });
  it("returns null when unclear", () => {
    expect(parseWallTime("Today 10:52 PM")).toBeNull();
    expect(parseWallTime(null)).toBeNull();
    expect(parseWallTime("sometime")).toBeNull();
  });
});

describe("dedupe", () => {
  it("drops the same image twice", () => {
    const a = msg({ hash: "same", datetime: "12 Dec 2026, 9:41 PM" });
    const b = msg({ hash: "same", datetime: "12 Dec 2026, 9:41 PM" });
    const t = buildTimeline([a, b]);
    expect(t.events).toHaveLength(1);
    expect(t.duplicates).toEqual([{ id: b.id, duplicateOf: a.id, reason: "same_image" }]);
  });
  it("drops near-identical text from the same sender within 2 minutes", () => {
    const t = buildTimeline([
      msg({ text: "Chidi is a thief, pay now!", datetime: "12 Dec 2026, 9:41 PM" }),
      msg({ text: "Chidi is a thief. Pay now", datetime: "12 Dec 2026, 9:42 PM" }),
    ]);
    expect(t.events).toHaveLength(1);
    expect(t.duplicates[0].reason).toBe("same_sender_similar_text");
  });
  it("keeps the same text more than 2 minutes apart, or from another sender, or different text", () => {
    const t = buildTimeline([
      msg({ text: "pay now", datetime: "12 Dec 2026, 9:41 PM" }),
      msg({ text: "pay now", datetime: "12 Dec 2026, 9:45 PM" }),
      msg({ text: "pay now", datetime: "12 Dec 2026, 9:45 PM", sender: "0805 000 1111" }),
      msg({ text: "we will post your picture", datetime: "12 Dec 2026, 9:45 PM" }),
    ]);
    expect(t.events).toHaveLength(4);
  });
  it("does not dedupe messages with no time", () => {
    expect(buildTimeline([msg({ text: "pay now" }), msg({ text: "pay now" })]).events).toHaveLength(2);
  });
  it("splits call logs into calls and drops repeated calls", () => {
    const call = { number: "0805 111 2233", datetime: "12 Dec 2026, 10:52 PM", missed: true };
    const t = buildTimeline([
      msg({ kind: "call_log", text: null, calls: [call, { ...call, datetime: "12 Dec 2026, 10:41 PM" }] }),
      msg({ kind: "call_log", text: null, calls: [call] }),
    ]);
    expect(t.events.filter((e) => e.type === "call")).toHaveLength(2);
    expect(t.duplicates.map((d) => d.reason)).toEqual(["same_call"]);
  });
  it("ignores non-message screens", () => {
    expect(buildTimeline([msg({ kind: "loan_offer", text: "Loan offer" })]).events).toHaveLength(0);
  });
});

describe("counts", () => {
  const readings = [
    msg({ recipient: "Mrs Okafor", datetime: "12 Dec 2026, 9:41 PM", text: "a" }),
    msg({ recipient: "mrs okafor", datetime: "13 Dec 2026, 10:00 AM", text: "b" }),
    msg({ recipient: "Pastor Ben", datetime: "14 Dec 2026, 7:30 AM", text: "c" }),
    msg({ recipient: null, datetime: "14 Dec 2026, 2:00 PM", text: "d" }),
    msg({ datetime: null, text: "e", recipient_is_contact: false }),
    msg({ kind: "call_log", text: null, calls: [{ number: "1", datetime: "14 Dec 2026, 10:30 PM", missed: true }, { number: "1", datetime: "14 Dec 2026, 11:30 AM", missed: false }] }),
  ];
  const c = computeCounts(buildTimeline(readings).events);
  it("counts per day", () => {
    expect(c.messages).toBe(5);
    expect(c.calls).toBe(2);
    expect(c.messagesPerDay).toEqual({ "2026-12-12": 1, "2026-12-13": 1, "2026-12-14": 2 });
    expect(c.callsPerDay).toEqual({ "2026-12-14": 2 });
  });
  it("counts distinct named contacts and keeps unnamed separate", () => {
    expect(c.distinctContactsReached).toBe(2);
    expect(c.unnamedContactMessages).toBe(1);
  });
  it("counts outside 8am to 8pm, undated, and the day span", () => {
    expect(c.outsideHoursEvents).toBe(3); // 9:41pm, 7:30am, 10:30pm
    expect(c.undatedEvents).toBe(1);
    expect(c.daysSpan).toBe(3);
  });
  it("handles an empty case", () => {
    expect(computeCounts([])).toMatchObject({ messages: 0, calls: 0, daysSpan: 0, distinctContactsReached: 0 });
  });
});
