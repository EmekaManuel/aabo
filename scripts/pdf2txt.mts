import { readFileSync, writeFileSync } from "node:fs";
import { extractText, getDocumentProxy } from "unpdf";
const [inp, out] = process.argv.slice(2);
const pdf = await getDocumentProxy(new Uint8Array(readFileSync(inp)));
const { text } = await extractText(pdf, { mergePages: false });
writeFileSync(out, (text as string[]).map((t, i) => `\n=== PAGE ${i + 1} ===\n${t}`).join(""));
console.log(inp, pdf.numPages, "pages");
