// Copies the generated sample case into public/ so "Try with a sample case" works in the browser.
import { mkdirSync, rmSync, readdirSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
const SRC = "fixtures/sample-case", DST = "public/sample-case";
rmSync(DST, { recursive: true, force: true }); mkdirSync(DST, { recursive: true });
const files = readdirSync(SRC).filter((f) => f.endsWith(".png")).sort();
files.forEach((f) => copyFileSync(`${SRC}/${f}`, `${DST}/${f}`));
const gt = JSON.parse(readFileSync(`${SRC}/ground-truth.json`, "utf8"));
writeFileSync(`${DST}/manifest.json`, JSON.stringify({ form: { ...gt.form, state: "Lagos", complained: "", complainedOn: "" }, files }, null, 2));
console.log("synced", files.length);
