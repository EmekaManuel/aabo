// Renders every screen in one theme and width for design review.
// Usage: pnpm exec tsx scripts/design-shots.mts <outDir> <dark|light> <width> [--app]   (server on :3100)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const [out, theme = "dark", w = "1440"] = process.argv.slice(2);
const withApp = process.argv.includes("--app");
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: +w, height: +w < 600 ? 844 : 900 }, deviceScaleFactor: +w < 600 ? 2 : 1 });
await pg.addInitScript((t) => localStorage.setItem("aabo-theme", t), theme);
const errors: string[] = [];
pg.on("pageerror", (e) => errors.push("page: " + e.message));
pg.on("console", (m) => { if (m.type() === "error" && !/ERR_NETWORK_CHANGED/.test(m.text())) errors.push("console: " + m.text()); });
const tag = `${theme}-${w}`;
const shot = (n: string, full = true) => pg.screenshot({ path: `${out}/${tag}-${n}.png`, fullPage: full });
await pg.goto("http://localhost:3100/");
await pg.waitForTimeout(400);
await shot("00-hero", false);
await pg.locator("#how").scrollIntoViewIfNeeded(); // let the hero replay finish while scrolled through
await pg.evaluate(() => window.scrollTo(0, 0));
await pg.waitForTimeout(9500);
await shot("01-landing");
for (const id of ["problem", "how", "mechanism", "rules", "nexus", "trust", "begin"]) await pg.locator(`#${id}`).screenshot({ path: `${out}/${tag}-sec-${id}.png` });
await pg.evaluate(() => window.scrollTo(0, 0));
await pg.getByRole("button", { name: /Start your case/ }).nth(1).click(); // the hero button opens the start modal
await pg.getByRole("dialog").waitFor();
await pg.waitForTimeout(400);
await shot("01b-start-modal", false);
await pg.keyboard.press("Escape");
await pg.locator("footer").screenshot({ path: `${out}/${tag}-sec-footer.png` });
if (withApp) {
  await pg.getByRole("button", { name: "Try with a sample case" }).first().click();
  await pg.getByRole("menuitem", { name: /Screenshots/ }).click();
  await pg.waitForURL("**/run");
  await pg.waitForTimeout(3500);
  await shot("02-run-live", false);
  await pg.getByRole("link", { name: /See your case/ }).waitFor({ timeout: 300_000 });
  await shot("03-run-done");
  // client-side navigation only: a reload would (by design) lose the case
  await pg.getByRole("link", { name: /See your case/ }).first().click();
  await pg.waitForURL("**/case"); await pg.waitForTimeout(600);
  await shot("04-case");
  await pg.getByRole("button", { name: "These are right" }).click().catch(() => {});
  await pg.getByRole("radio", { name: "No, it did not" }).click().catch(() => {});
  await pg.waitForTimeout(300);
  await shot("05-case-confirmed");
  const nav = async (label: string, url: string) => {
    const link = pg.locator(`aside a:has-text("${label}")`).first();
    if (await link.isVisible()) await link.click();
    else { await pg.getByRole("button", { name: "Open menu" }).click(); await pg.locator(`aside a:has-text("${label}")`).last().click(); }
    await pg.waitForURL(`**${url}`); await pg.waitForTimeout(600);
  };
  await nav("Timeline", "/timeline"); await shot("06-timeline");
  await pg.locator("button:has(svg) >> text=/^(Reg\\.|s\\. |Schedule)/").first().click().catch(() => {});
  await pg.waitForTimeout(400); await shot("07-rule-drawer", false); await pg.keyboard.press("Escape");
  await nav("Documents", "/documents");
  await pg.getByRole("button", { name: /Write all four drafts/ }).click();
  await pg.waitForFunction(() => document.querySelectorAll("textarea").length >= 5, null, { timeout: 150_000 }).catch(() => {});
  await pg.waitForTimeout(500); await shot("08-documents");
  await nav("Ask Aabo", "/ask"); await shot("09-ask-empty", false);
  await pg.getByRole("button", { name: "Can they call my boss?" }).click();
  await pg.getByText(/rules? cited|No rule in the library/).first().waitFor({ timeout: 120_000 }).catch(() => {});
  await pg.waitForTimeout(400); await shot("10-ask");
  await nav("Routing", "/routing"); await shot("11-routing");
  await pg.keyboard.press("Meta+k"); await pg.waitForTimeout(300); await shot("12-command", false); await pg.keyboard.press("Escape");
}
await b.close();
console.log(errors.length ? "ERRORS:\n" + errors.join("\n") : "no errors");
