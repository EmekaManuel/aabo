import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import JSZip from "jszip";
import { parseWhatsAppChat, guessAgent, chatToReadings } from "@/lib/whatsapp";
import { buildTimeline, computeCounts } from "@/lib/timeline";

const ANDROID = `13/12/2026, 08:02 - Messages and calls are end-to-end encrypted. No one outside of this chat can read them.
13/12/2026, 22:15 - Recovery Agent: Pay ₦13,000 today or police will arrest you.
13/12/2026, 22:16 - Chidi: Please stop calling at night.
13/12/2026, 22:17 - Recovery Agent: We have messaged your contacts.
Everybody go know.
13/12/2026, 22:18 - Recovery Agent: <Media omitted>
13/12/2026, 22:19 - Recovery Agent: Missed voice call
14/12/2026, 07:05 - Recovery Agent: This message was deleted`;

const IOS = `[13/12/26, 10:15:03 PM] Recovery Agent: Pay N13,000 now
‎[13/12/26, 10:16:40 PM] Chidi: I will pay Friday
‎[13/12/26, 10:20:00 PM] Recovery Agent: ‎Missed voice call
[14/12/26, 9:01:00 AM] Recovery Agent: ‎image omitted`;

describe("WhatsApp export parsing", () => {
  it("reads Android lines, joins continuation lines, skips system and media lines", () => {
    const c = parseWhatsAppChat(ANDROID);
    expect(c.messages.map((m) => [m.at, m.author])).toEqual([
      ["2026-12-13 22:15", "Recovery Agent"], ["2026-12-13 22:16", "Chidi"], ["2026-12-13 22:17", "Recovery Agent"], ["2026-12-13 22:19", "Recovery Agent"],
    ]);
    expect(c.messages[2].text).toBe("We have messaged your contacts.\nEverybody go know.");
    expect(c.messages[3].call).toBe("missed");
    expect(c.skipped).toBe(3);
    expect(c.participants[0]).toEqual({ name: "Recovery Agent", count: 3 });
  });

  it("reads iOS lines with brackets, seconds, 12-hour times, two-digit years and direction marks", () => {
    const c = parseWhatsAppChat(IOS);
    expect(c.messages.map((m) => m.at)).toEqual(["2026-12-13 22:15", "2026-12-13 22:16", "2026-12-13 22:20"]);
    expect(c.messages[2].call).toBe("missed");
    expect(c.messages.every((m) => !/‎/.test(m.text))).toBe(true);
  });

  it("detects month-first (US) exports from the dates themselves", () => {
    const c = parseWhatsAppChat("12/13/2026, 22:15 - A: hi\n12/14/2026, 09:00 - A: pay");
    expect(c.dayFirst).toBe(false);
    expect(c.messages.map((m) => m.at)).toEqual(["2026-12-13 22:15", "2026-12-14 09:00"]);
  });

  it("guesses the agent from the export's file name, else the most active person", () => {
    const c = parseWhatsAppChat(ANDROID);
    expect(guessAgent(c, ["WhatsApp Chat with Chidi.txt"])).toBe("Chidi");
    expect(guessAgent(c, ["export.zip"])).toBe("Recovery Agent");
  });

  it("turns only the agent's lines into readings, with unique ids and naira amounts", () => {
    const r = chatToReadings(parseWhatsAppChat(ANDROID), "Recovery Agent");
    expect(r.map((x) => x.kind)).toEqual(["message", "message", "call_log"]);
    expect(new Set(r.map((x) => x.hash)).size).toBe(3);
    expect(r[0].amounts_ngn).toEqual([13000]);
    expect(r.every((x) => x.sender === "Recovery Agent" && x.recipient_is_contact === false)).toBe(true);
  });

  it("never merges two chat lines as duplicates, even when the text repeats a minute apart", () => {
    const c = parseWhatsAppChat("13/12/2026, 22:15 - A: Pay now\n13/12/2026, 22:16 - A: Pay now\n13/12/2026, 22:16 - A: Missed voice call\n13/12/2026, 22:16 - A: Missed voice call");
    const { events, duplicates } = buildTimeline(chatToReadings(c, "A"));
    expect(duplicates).toEqual([]);
    expect(events).toHaveLength(4);
  });

  it("parses the shipped sample export", async () => {
    const zip = await JSZip.loadAsync(readFileSync("public/sample-case/whatsapp-sample.zip"));
    const name = Object.keys(zip.files).find((n) => n.endsWith(".txt"))!;
    const c = parseWhatsAppChat(await zip.files[name].async("string"));
    const agent = guessAgent(c, [name])!;
    expect(agent).toBe("Recovery Kobo Bridge (sample)");
    const counts = computeCounts(buildTimeline(chatToReadings(c, agent)).events);
    expect(counts.messages).toBe(130);
    expect(counts.calls).toBe(55);
    expect(counts.daysSpan).toBe(7);
  });
});
