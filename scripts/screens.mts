// Drives the running app through the sample case and screenshots every screen.
// Usage: pnpm exec tsx scripts/screens.mts <outDir> <width> <height>   (server must be running on :3100)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";

const [out = "fixtures/screens", w = "1920", h = "1080"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const tag = `${w}`;
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: +w, height: +h } });
const pg = await ctx.newPage();
const errors: string[] = [];
pg.on("pageerror", (e) => errors.push("pageerror: " + e.message));
pg.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
const shot = (name: string, full = true) => pg.screenshot({ path: `${out}/${tag}-${name}.png`, fullPage: full });

await pg.goto("http://localhost:3100/");
await shot("1-start-empty");
await pg.getByRole("button", { name: "Try with a sample case" }).first().click();
await pg.getByRole("menuitem", { name: /Screenshots/ }).click();
await pg.waitForURL("**/run");
await pg.waitForTimeout(2500);
await shot("2-run-reading", false);
await pg.getByRole("link", { name: /See your case/ }).waitFor({ timeout: 300_000 });
await shot("3-run-done");

await pg.getByRole("link", { name: /See your case/ }).click();
await pg.waitForURL("**/case");
await pg.waitForTimeout(500);
await shot("4-case-provisional");
await pg.getByRole("button", { name: "These are right" }).click();
await pg.getByRole("button", { name: "No, it did not" }).click();
await pg.waitForTimeout(300);
await shot("5-case-confirmed");

await pg.getByRole("link", { name: "Timeline" }).first().click();
await pg.waitForURL("**/timeline");
await pg.waitForTimeout(500);
await shot("6-timeline");
await pg.locator("button", { hasText: /^Art|Reg\.|s\. /}).first().click().catch(() => {});
await pg.waitForTimeout(300);
await shot("7-timeline-rule-drawer", false);
await pg.keyboard.press("Escape");
await pg.getByText("Close ✕").click().catch(() => {});

await pg.getByRole("link", { name: "Routing" }).first().click();
await pg.waitForURL("**/routing");
await pg.waitForTimeout(300);
await shot("8-routing");

await pg.getByRole("link", { name: "Documents" }).first().click();
await pg.waitForURL("**/documents");
await pg.getByRole("button", { name: "Write all four drafts" }).click();
await pg.waitForFunction(() => document.querySelectorAll("textarea").length >= 5, null, { timeout: 90_000 });
await shot("9-documents");
const [dl] = await Promise.all([pg.waitForEvent("download", { timeout: 60_000 }), pg.getByRole("button", { name: "Download evidence pack" }).click()]);
await dl.saveAs(`${out}/${tag}-pack.pdf`);
console.log("pdf saved", dl.suggestedFilename());
await pg.getByRole("link", { name: "Ask" }).first().click();
await pg.waitForURL("**/ask");
await pg.getByRole("button", { name: "Can they call my boss?" }).click();
await pg.getByText(/Rules? |rule|contacts/).first().waitFor({ timeout: 90_000 });
await pg.waitForTimeout(8000);
await shot("10-ask");

// delete everything
await pg.getByRole("button", { name: "Delete everything" }).click();
await pg.getByRole("button", { name: "Yes, delete everything" }).click();
await pg.waitForURL("http://localhost:3100/");
await pg.waitForTimeout(300);
const thumbsAfterDelete = await pg.locator("img").count();
console.log("images on page after delete:", thumbsAfterDelete);
await b.close();
console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no console or page errors");
