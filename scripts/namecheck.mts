import { loadRegisterFromDisk, checkRegister } from "../lib/register.ts";
const rows = await loadRegisterFromDisk();
for (const n of process.argv.slice(2)) {
  const r = checkRegister(rows, { app: n, company: n });
  console.log(n.padEnd(18), r.kind, "score" in r ? r.score.toFixed(2) + " " + r.matched : "");
}
