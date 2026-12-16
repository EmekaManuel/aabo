import type { TimelineEvent } from "./timeline";
import type { IncidentInput } from "./schemas";

const key = (s: string | null) => (s ?? "unknown").replace(/\s+/g, " ").trim();

/** One incident per message; calls are grouped per number and day, with the facts written by code. */
export function buildIncidents(events: TimelineEvent[]): IncidentInput[] {
  const out: IncidentInput[] = [];
  const groups = new Map<string, TimelineEvent[]>();
  for (const e of events) {
    if (e.type === "message") {
      out.push({ id: e.id, type: "message", sender: e.sender, at: e.at, to_contact: e.toContact, text: e.text ?? "" });
    } else {
      const day = e.at ? e.at.slice(0, 10) : "undated";
      const k = `${key(e.sender)}|${day}`;
      groups.set(k, [...(groups.get(k) ?? []), e]);
    }
  }
  for (const [k, list] of groups) {
    const [num, day] = k.split("|");
    const times = list.map((c) => c.at).filter((a): a is string => !!a && a.length >= 16).map((a) => a.slice(11, 16)).sort();
    const missed = list.filter((c) => c.missed).length;
    const night = times.filter((t) => +t.slice(0, 2) < 8 || +t.slice(0, 2) >= 20).length;
    const parts = [`${list.length} call${list.length === 1 ? "" : "s"} (${missed} missed) from ${num}`, day === "undated" ? "on an unknown date" : `on ${day}`];
    if (times.length) parts.push(`between ${times[0]} and ${times[times.length - 1]}`);
    if (night) parts.push(`${night} of them outside 08:00 to 20:00`);
    out.push({ id: `call:${num}:${day}`, type: "call_group", sender: num, at: list.find((c) => c.at)?.at ?? null, to_contact: false, text: parts.join(", ") });
  }
  return out.sort((a, b) => (a.at && b.at ? a.at.localeCompare(b.at) : a.at ? -1 : b.at ? 1 : 0));
}

/** Which screenshots back each incident (including duplicate screenshots of the same thing). */
export function incidentSources(
  events: TimelineEvent[],
  duplicates: { id: string; duplicateOf: string }[],
  extra: Record<string, string[]> = {},
): Record<string, string[]> {
  const out: Record<string, Set<string>> = {};
  const add = (id: string, src: string) => { (out[id] ??= new Set()).add(src); };
  for (const e of events) {
    if (e.type === "message") add(e.id, e.sourceId);
    else add(`call:${key(e.sender)}:${e.at ? e.at.slice(0, 10) : "undated"}`, e.sourceId);
  }
  for (const [id, srcs] of Object.entries(extra)) srcs.forEach((s) => add(id, s));
  for (const d of duplicates) {
    const kept = d.duplicateOf.split(":")[0], dup = d.id.split(":")[0];
    for (const id of Object.keys(out)) if (out[id].has(kept)) add(id, dup);
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v]]));
}
