import { listRules, excludedRules } from "../lib/rules.ts";
console.log("loaded", listRules().length, listRules().map((r) => r.id).join(", "));
console.log("excluded", JSON.stringify(excludedRules()));
console.log([...new Set(listRules().map((r) => `${r.verified_by} ${r.verified_on}`))]);
