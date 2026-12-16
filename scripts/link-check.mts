// Checks that every link in the app goes somewhere real.
// Usage: pnpm exec tsx scripts/link-check.mts [baseUrl]   (default http://localhost:3100, a running build)
// - every <a href> on every page: internal paths load (200, no Next 404 page), #hash targets exist
// - "#start" links open the start modal
// - sidebar, logo and ⌘K items land on the right URL after a client-side click
// - external links answer (status < 400; some government sites block bots, reported separately)
import { chromium, type Page } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3100";
const PAGES = ["/", "/run", "/case", "/timeline", "/documents", "/ask", "/routing", "/verify"];
const fails: string[] = [];
const warns: string[] = [];
const ok = (cond: boolean, msg: string) => { if (!cond) fails.push(msg); };

const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1440, height: 900 } });
const errors: string[] = [];
pg.on("pageerror", (e) => errors.push(`${pg.url()} page error: ${e.message}`));

const is404 = async (p: Page) => (await p.locator("text=This page could not be found").count()) > 0;

const external = new Set<string>();
const internal = new Map<string, string>(); // href -> first page it was seen on

for (const path of PAGES) {
  const res = await pg.goto(BASE + path, { waitUntil: "networkidle" });
  ok(res?.status() === 200 && !(await is404(pg)), `${path} does not load (status ${res?.status()})`);
  const hrefs = await pg.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href")!));
  for (const h of hrefs) {
    if (/^https?:/.test(h)) external.add(h);
    else if (/^(mailto|tel):/.test(h)) continue;
    else if (!internal.has(h)) internal.set(h, path);
  }
}

// Internal links: load the target and check the hash target exists.
for (const [h, from] of internal) {
  const url = new URL(h, BASE + from);
  // A hash change on the same page is a same-document navigation and returns no response: reload so we test a fresh visit.
  await pg.goto("about:blank");
  const res = await pg.goto(url.href, { waitUntil: "networkidle" });
  const where = `link "${h}" on ${from}`;
  ok(res?.status() === 200 && !(await is404(pg)), `${where}: ${url.pathname} gives ${res?.status()}`);
  if (url.hash === "#start") {
    ok(await pg.getByRole("dialog").isVisible().catch(() => false) || await pg.getByRole("dialog").waitFor({ timeout: 3000 }).then(() => true, () => false), `${where}: start modal did not open`);
  } else if (url.hash) {
    ok((await pg.locator(url.hash).count()) === 1, `${where}: no element ${url.hash} on ${url.pathname}`);
  }
}

// Client-side clicks: the landing page's "#start" links open the modal without leaving the page.
await pg.goto(BASE + "/", { waitUntil: "networkidle" });
for (const name of ["Start your case"]) {
  const btns = pg.getByRole("button", { name });
  for (let i = 0; i < await btns.count(); i++) {
    await btns.nth(i).click();
    ok(await pg.getByRole("dialog").waitFor({ timeout: 2000 }).then(() => true, () => false), `"${name}" button #${i + 1} did not open the modal`);
    await pg.keyboard.press("Escape");
    ok(await pg.getByRole("dialog").count() === 0, `Escape did not close the modal`);
  }
}
const footerStart = pg.locator("footer a", { hasText: "Start your case" });
await footerStart.click();
ok(await pg.getByRole("dialog").waitFor({ timeout: 2000 }).then(() => true, () => false), `footer "Start your case" did not open the modal`);
await pg.keyboard.press("Escape");
for (const [label, id] of [["How it works", "how"], ["Rules", "rules"], ["Nexus", "nexus"], ["Privacy", "trust"], ["FAQ", "faq"]]) {
  await pg.locator("header nav a", { hasText: label }).click();
  await pg.waitForTimeout(1500); // smooth scroll
  const top = await pg.locator(`#${id}`).evaluate((el) => el.getBoundingClientRect().top);
  ok(top > -5 && top < 200, `header "${label}" did not scroll to #${id} (top ${Math.round(top)})`);
}

// App shell: every sidebar item, the routing widget and the logo.
await pg.goto(BASE + "/case", { waitUntil: "networkidle" });
for (const [label, path] of [["Reading", "/run"], ["Overview", "/case"], ["Timeline", "/timeline"], ["Documents", "/documents"], ["Ask Aabo", "/ask"], ["Routing", "/routing"]]) {
  await pg.locator("aside nav a, nav a", { hasText: label }).first().click();
  await pg.waitForURL(BASE + path, { timeout: 5000 }).catch(() => {});
  ok(new URL(pg.url()).pathname === path && !(await is404(pg)), `sidebar "${label}" went to ${pg.url()}, expected ${path}`);
}
await pg.getByRole("link", { name: "Aabo home" }).first().click();
await pg.waitForURL(BASE + "/", { timeout: 5000 }).catch(() => {});
ok(new URL(pg.url()).pathname === "/", `logo went to ${pg.url()}`);

// No-case screens: "Start a case" / "Add screenshots" land on the start modal.
for (const path of ["/case", "/run"]) {
  await pg.goto(BASE + path, { waitUntil: "networkidle" });
  const a = pg.locator("main a[href='/#start']").first();
  if (await a.count()) {
    await a.click();
    ok(await pg.getByRole("dialog").waitFor({ timeout: 4000 }).then(() => true, () => false) && new URL(pg.url()).pathname === "/", `${path}: start link did not open the modal on /`);
  } else warns.push(`${path}: no start link found (a case may be loaded)`);
}

// ⌘K "Go to" items.
await pg.goto(BASE + "/routing", { waitUntil: "networkidle" });
for (const [label, path] of [["Reading", "/run"], ["Case overview", "/case"], ["Timeline", "/timeline"], ["Documents", "/documents"], ["Routing", "/routing"], ["Check an evidence pack", "/verify"], ["Start a case", "/"]]) {
  await pg.keyboard.press("ControlOrMeta+k");
  await pg.getByRole("dialog").waitFor({ timeout: 2000 });
  await pg.keyboard.type(label);
  await pg.keyboard.press("Enter");
  await pg.waitForURL((u) => u.pathname === path, { timeout: 5000 }).catch(() => {});
  ok(new URL(pg.url()).pathname === path, `⌘K "${label}" went to ${pg.url()}, expected ${path}`);
  await pg.waitForLoadState("networkidle");
  await pg.waitForTimeout(600); // let the new page's keyboard listeners attach
  if (label === "Start a case") ok(await pg.getByRole("dialog", { name: /Start your/ }).waitFor({ timeout: 3000 }).then(() => true, () => false), `⌘K "Start a case" did not open the modal`);
  await pg.keyboard.press("Escape");
}
await pg.goto(BASE + "/case", { waitUntil: "networkidle" });
await pg.keyboard.press("ControlOrMeta+k");
await pg.getByRole("dialog").waitFor({ timeout: 2000 });
await pg.keyboard.type("can they call my boss");
await pg.keyboard.press("Enter");
await pg.waitForURL((u) => u.pathname === "/ask", { timeout: 5000 }).catch(() => {});
ok(new URL(pg.url()).pathname === "/ask" && new URL(pg.url()).searchParams.get("q") === "can they call my boss", `⌘K "Ask Aabo: …" went to ${pg.url()}`);

await b.close();

// External links.
for (const h of external) {
  try {
    let r = await fetch(h, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(15000) });
    if (r.status >= 400) r = await fetch(h, { redirect: "follow", signal: AbortSignal.timeout(15000) });
    if (r.status >= 400) (r.status === 403 || r.status === 429 ? warns : fails).push(`external ${h}: ${r.status}`);
  } catch (e) { warns.push(`external ${h}: ${(e as Error).message} (may block scripts; check in a browser)`); }
}

console.log(`internal links: ${internal.size}, external links: ${external.size}`);
for (const e of errors) console.log("ERROR", e);
for (const w of warns) console.log("WARN ", w);
for (const f of fails) console.log("FAIL ", f);
console.log(fails.length || errors.length ? `${fails.length + errors.length} problem(s)` : "all links ok");
process.exit(fails.length || errors.length ? 1 : 0);
