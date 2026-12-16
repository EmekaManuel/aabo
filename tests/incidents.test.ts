import { describe, it, expect } from "vitest";
import { buildIncidents } from "../lib/incidents";
import type { TimelineEvent } from "../lib/timeline";

const call = (n: string, at: string | null, missed = true): TimelineEvent => ({ id: `c${Math.random()}`, sourceId: "s", type: "call", sender: n, recipient: null, toContact: false, at, text: null, missed });

describe("buildIncidents", () => {
  it("makes one incident per message", () => {
    const e: TimelineEvent = { id: "m1", sourceId: "s", type: "message", sender: "080", recipient: "Ada", toContact: true, at: "2026-12-12T21:41", text: "thief" };
    expect(buildIncidents([e])).toEqual([{ id: "m1", type: "message", sender: "080", at: "2026-12-12T21:41", to_contact: true, text: "thief" }]);
  });
  it("groups calls per number and day with code-written facts", () => {
    const out = buildIncidents([call("0805", "2026-12-14T10:30"), call("0805", "2026-12-14T22:10"), call("0805", "2026-12-14T23:00", false), call("0805", "2026-12-15T09:00"), call("0806", "2026-12-14T09:00")]);
    expect(out).toHaveLength(3);
    const g = out.find((i) => i.id === "call:0805:2026-12-14")!;
    expect(g.text).toBe("3 calls (2 missed) from 0805, on 2026-12-14, between 10:30 and 23:00, 2 of them outside 08:00 to 20:00");
  });
  it("keeps undated calls in their own group without inventing a date", () => {
    const out = buildIncidents([call("0805", null), call("0805", null)]);
    expect(out[0].text).toBe("2 calls (2 missed) from 0805, on an unknown date");
  });
});
