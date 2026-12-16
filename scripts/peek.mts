import "dotenv/config";
import { readFileSync } from "node:fs";
import { POST } from "../app/api/read/route.ts";
for (const f of process.argv.slice(2)) {
  const image = `data:image/png;base64,${readFileSync(f).toString("base64")}`;
  const j = await (await POST(new Request("http://l/api/read", { method: "POST", body: JSON.stringify({ image }) }))).json();
  console.log(f.split("/").pop(), JSON.stringify(j.data ?? j));
}
