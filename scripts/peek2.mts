import "dotenv/config";
import { readFileSync } from "node:fs";
import { POST } from "../app/api/read/route.ts";
import { buildTimeline, type Reading } from "../lib/timeline.ts";
const rs: Reading[] = [];
for (const f of ["m05-mr-bello", "d02-rescreenshot-of-m05"]) {
  const image = `data:image/png;base64,${readFileSync(`fixtures/sample-case/${f}.png`).toString("base64")}`;
  const j = await (await POST(new Request("http://l", { method: "POST", body: JSON.stringify({ image }) }))).json();
  rs.push({ id: f, hash: f, ...j.data });
}
const t = buildTimeline(rs);
console.log(t.events.map((e) => [e.id, e.sender, e.at, e.text?.slice(0, 40)]), t.duplicates);
