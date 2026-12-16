import { describe, it, expect } from "vitest";
import { buildTimeline, computeCounts, formatPhone, parseWallTime, repairPhoneNumbers, type Reading } from "../lib/timeline";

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
  it("ignores forward wrappers and line breaks when comparing text", () => {
    const body = "Good morning sir, your staff Chidi Eze is a thief who stole money from Kobo Bridge. Warn him.";
    const t = buildTimeline([
      msg({ text: `Forwarded\nFrom +234 803 555 0142:\n${body}`, datetime: "12 Dec 2026, 9:30 AM" }),
      msg({ text: body.replace("is a thief", "is a\nthief"), datetime: "12 Dec 2026, 9:30 AM" }),
    ]);
    expect(t.events).toHaveLength(1);
    expect(t.duplicates[0].reason).toBe("same_sender_similar_text");
  });
  it("does not treat two different forwarded messages as duplicates", () => {
    const t = buildTimeline([
      msg({ text: "Forwarded\nFrom +234 803 555 0142:\nChidi is a thief, pay Kobo Bridge now", datetime: "12 Dec 2026, 9:30 AM" }),
      msg({ text: "Forwarded\nFrom +234 803 555 0142:\nWe will post your picture if you do not pay", datetime: "12 Dec 2026, 9:31 AM" }),
    ]);
    expect(t.events).toHaveLength(2);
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

describe("phone number repair", () => {
  it("snaps a number with a dropped digit to the valid number seen elsewhere", () => {
    const m = repairPhoneNumbers(["0805 111 2233", "0805 111 2233", "0805 111 223", "0805 111 22333"]);
    expect(m.get("0805 111 223")).toBe("0805 111 2233");
    expect(m.get("0805 111 22333")).toBe("0805 111 2233");
    expect(m.has("0805 111 2233")).toBe(false);
  });
  it("never merges two valid numbers that differ by one digit", () => {
    expect(repairPhoneNumbers(["0805 111 2233", "0805 111 2234"]).size).toBe(0);
  });
  it("leaves an invalid number alone when no valid neighbour exists, and ignores names", () => {
    expect(repairPhoneNumbers(["0805 111 223", "Recovery Kobo Bridge", null]).size).toBe(0);
  });
  it("does not guess when two valid numbers are equally close and equally frequent", () => {
    expect(repairPhoneNumbers(["0805 111 2233", "0805 111 2234", "0805 111 223"]).size).toBe(0);
  });
  it("handles +234 numbers", () => {
    expect(repairPhoneNumbers(["+234 803 555 0142", "+234 803 555 014"]).get("+234 803 555 014")).toBe("+234 803 555 0142");
  });
  it("is applied in the timeline and reported", () => {
    const call = (n: string, dt: string) => msg({ kind: "call_log", text: null, calls: [{ number: n, datetime: dt, missed: true }] });
    const t = buildTimeline([call("0805 111 2233", "14 Dec 2026, 9:00 AM"), call("0805 111 223", "14 Dec 2026, 10:00 AM")]);
    expect(t.numberRepairs).toEqual([{ from: "0805 111 223", to: "0805 111 2233" }]);
    expect(new Set(t.events.map((e) => e.sender))).toEqual(new Set(["0805 111 2233"]));
  });
});

describe("phone formatting", () => {
  it("gives every spelling of one number the same format", () => {
    for (const v of ["08051112233", "0805-111-2233", "0805 111 2233", "+234 805 111 2233", "+2348051112233"]) expect(formatPhone(v)).toBe("0805 111 2233");
  });
  it("leaves names and invalid numbers alone", () => {
    expect(formatPhone("Recovery Kobo Bridge")).toBe("Recovery Kobo Bridge");
    expect(formatPhone("0805 111 223")).toBe("0805 111 223");
  });
  it("groups differently written numbers into one call group", () => {
    const call = (n: string, dt: string) => msg({ kind: "call_log", text: null, calls: [{ number: n, datetime: dt, missed: true }] });
    const t = buildTimeline([call("08051112233", "14 Dec 2026, 9:00 AM"), call("0805-111-2233", "14 Dec 2026, 10:00 AM"), call("+234 805 111 2233", "14 Dec 2026, 11:00 AM")]);
    expect(new Set(t.events.map((e) => e.sender))).toEqual(new Set(["0805 111 2233"]));
  });
});
