import { describe, it, expect } from "vitest";
import { complaintCalendar, fold } from "@/lib/ics";

const cal = complaintCalendar("2026-12-16", { lender: "Kobo Bridge (sample)", now: new Date("2026-12-16T10:00:00Z") });
const unfolded = cal.replace(/\r\n /g, "");

describe("complaint reminders calendar", () => {
  it("is a valid VCALENDAR with CRLF line ends and three all-day events", () => {
    expect(cal.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
    expect(cal.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(cal.replace(/\r\n/g, "")).not.toMatch(/\n/);
    expect(unfolded.match(/BEGIN:VEVENT/g)).toHaveLength(3);
  });

  it("puts each deadline on the date the deadline code computes", () => {
    expect(unfolded.match(/DTSTART;VALUE=DATE:\d{8}/g)).toEqual(["DTSTART;VALUE=DATE:20261217", "DTSTART;VALUE=DATE:20261218", "DTSTART;VALUE=DATE:20261230"]);
    expect(unfolded).toContain("DTEND;VALUE=DATE:20261231");
  });

  it("uses stable ids, so importing twice updates instead of duplicating", () => {
    expect(complaintCalendar("2026-12-16")).toContain("UID:fccpc-escalation-20261216@aabo");
  });

  it("escapes commas, semicolons and new lines, and cites the rule and the FCCPC address", () => {
    expect(unfolded).toContain("SUMMARY:You can now escalate to the FCCPC (Kobo Bridge (sample))");
    expect(unfolded).toContain("lenderstaskforce@fccpc.gov.ng");
    expect(unfolded).toMatch(/Reg\. 22\(d\)/);
    expect(unfolded).toMatch(/Guidelines paras 43 to 45\\, after|Guidelines paras 43 to 45: after/);
    expect(unfolded).toMatch(/\\n\\nGeneral information/);
  });

  it("folds long lines at 75 bytes without splitting a character", () => {
    expect(cal.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    const f = fold("DESCRIPTION:" + "₦".repeat(40));
    expect(f.split("\r\n ").join("")).toBe("DESCRIPTION:" + "₦".repeat(40));
  });

  it("rejects an invalid date", () => {
    expect(() => complaintCalendar("not a date")).toThrow();
  });
});
