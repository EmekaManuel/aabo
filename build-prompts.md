# Aabo — build plan and prompts

Run these in order in your coding agent connected through Fireworks Nexus with the model set to **Nexus Auto**. Put `CLAUDE.md` (from `claude/aabo/CLAUDE.md` in this project) in the repo root first. Each prompt ends with "commit, update PROGRESS.md, stop and report". Read the report before pasting the next prompt.

All times are Lagos (UTC+1). **Hard stop: submit by Sun 20 Dec, 22:00** (official deadline Mon 21 Dec, 08:59).

## Schedule

| When | Work | Prompt |
|---|---|---|
| **Wed 16, afternoon** | Setup; Nexus API spike + legal sources | 0, 1 |
| Wed 16, 18:00–midnight | Post today's Ultra-fast challenge. **You (human) verify the rule library quotes** against the official PDFs (about 1 hour) | — |
| Wed 16, evening | Scaffold, rules, register, cost + deadline calculators | 2 |
| **Thu 17** | Screenshot reading, classification, rule matching; sample-case generator | 3, 4 |
| **Fri 18** | UI end to end (Start → Reading → Case → Timeline → Documents → Routing). Show at the prototype showcase if you can | 5 |
| **Sat 19** | Evidence pack PDF, drafts, Ask Aabo; hardening, deploy | 6, 7 |
| **Sun 20** | Re-check the legal status, README, video (your own voice), submit by 22:00 | 8 |

With teammates: one person on calculators, register and rules (2), one on model steps and Ask (3, 6), one on UI, PDF and video (5, 8). Everyone reads CLAUDE.md first.

**A usable build must exist by Friday night.**

---

## Prompt 0 — Setup (you, by hand, 20 min)

1. Register for the Buildathon (Indie track) with your Nexus account email. Each teammate registers individually.
2. Install Nexus by following the Nexus Quickstart (docs.fireworks.ai/nexus/quickstart), then:
   ```bash
   mkdir aabo && cd aabo && git init
   # copy CLAUDE.md into this folder
   nexus claude        # or: nexus codex / nexus opencode
   ```
   Set the model to **Nexus Auto** in the agent.
3. Create a Fireworks API key for the app and put it in `.env` as `FIREWORKS_API_KEY=...` (optional `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` if you chose "open + closed").
4. Create an empty GitHub repo; first commit with CLAUDE.md and a `.gitignore` containing `.env`.

---

## Prompt 1 — Nexus spike + legal sources (Wed 16, ~2 hrs)

```text
Read CLAUDE.md fully. Do not build the app yet.

Part A — Nexus API spike
Create a minimal pnpm + TypeScript workspace (Next.js comes in Prompt 2). Install openai, zod, dotenv, tsx, playwright.
Write lib/nexus.ts: OpenAI SDK client, baseURL https://api.fireworks.ai/inference/v1, FIREWORKS_API_KEY; send x-anthropic-api-key / x-openai-api-key headers if those env vars exist. callModel({ purpose, messages, schema?, tools? }) with model "auto": measure latency, read the response `model` field and usage, compute tokens/s and estimated cost, validate with zod (retry once with the error), and append { purpose, model, latency_ms, tokens_in, tokens_out, tps, est_cost_usd, ok } to an in-memory log.

Then scripts/spike.ts. Record answers with evidence in PROGRESS.md "Measured numbers":
1. Text call with "auto": which model served it?
2. JSON: does response_format json_object/json_schema work with auto? Else is "JSON only" + zod reliable (20 calls, count failures)?
3. Images: render 3 sample screenshots from HTML with Playwright (an SMS thread, a WhatsApp message, a call log; stamped SAMPLE). Send as image_url parts with "auto". Does it work, which model, how accurate vs the known text (10 runs each)? If auto doesn't accept images, find a Fireworks vision model in the current Fireworks docs/model list, test it the same way, record its exact ID. That model is used ONLY for screenshot_read.
4. Tool calls with auto: one tool, called correctly?
5. Routing variety: 10 easy calls (classify one short message), 10 medium (classify 15 incidents), 5 hard (match a 12-incident case to a 15-rule library with reasons). Which models served each group?
6. Concurrency: 60 screenshot_read calls at concurrency 6, 12, 24: p50/p95, error rate, total time.
7. PDF: try @react-pdf/renderer vs Playwright print-to-PDF for a 10-page evidence pack with images; pick one.

Part B — Legal sources (do not write rules from memory)
1. Download the official DEON Consumer Lending Regulations 2025 PDF and the DEON Guidelines 2025 PDF from fccpc.gov.ng into sources/ (not committed if licensing is unclear; record URLs). Extract the text.
2. Find the official Nigeria Data Protection Act 2023 text (ndpc.gov.ng or the official gazette) and the Constitution s.37.
3. Draft rules/rules.json with the rules listed in CLAUDE.md "The legal basis". For each: exact section, a verbatim quote of at most 40 words copied from the extracted text, the official URL, applies_when in plain words. Leave verified_by and verified_on EMPTY. If you can't find a provision where CLAUDE.md says it is, write that in PROGRESS.md "Rules verification log" and don't invent one.
4. Find the FCCPC's official published register of approved digital lenders (fccpc.gov.ng). Record the URL and its date. Extract to data/register.csv (company, app names, status, source_url, snapshot_date). If it can't be found or extracted, say so and stop on this item.
5. Search for the current status of the DEON Regulations (the April 2026 injunction and the later Federal High Court judgment) and record what official sources say, with dates and links.
6. Find the NDPC's official complaint channel and one Nigerian mental-health support line from an official or well-established source. Record both with links, or "not verified".

Write "Decisions" (concurrency, whether screenshot_read is pinned, JSON strategy, PDF approach, host) and end with GO / GO WITH CHANGES / RETHINK. Commit, stop and report. I will verify the rules by hand before Prompt 2.
```

**After Prompt 1 (you, ~1 hr):** open each rule in `rules.json`, find the quote in the official PDF, fix it if needed, and fill `verified_by` (your name) and `verified_on` (date). Delete any rule you can't verify. This is what makes Aabo trustworthy.

---

## Prompt 2 — Scaffold, rules, register, calculators (Wed 16 evening, ~3 hrs)

```text
Read CLAUDE.md and PROGRESS.md.

1. Scaffold Next.js (App Router, TS strict, Tailwind) keeping lib/nexus.ts. Add vitest. Add the design tokens from CLAUDE.md "Design" with light and dark themes.
2. lib/rules.ts: load rules.json; exclude any rule without verified_by and verified_on (log which); export getRule(id) and listRules(). Test: unknown and unverified ids are rejected.
3. lib/register.ts: load data/register.csv; normalise names (strip limited/ltd/nigeria/technologies/punctuation); match app or company name; ≥0.9 listed, 0.75–0.9 possible match, else not found. Return the exact wording from CLAUDE.md with the snapshot date. Tests with 15 cases (exact, brand vs company, typos, not present).
4. lib/cost.ts: the true cost calculator exactly as in CLAUDE.md (amount received as principal, period rate, simple annual, compound annual, working shown step by step). Tests including the example (₦8,500 received, ₦13,000 in 7 days), zero/negative/missing inputs, multiple instalments (sum and use the final due date; record the simplification in PROGRESS.md).
5. lib/deadlines.ts: given the first complaint date to the lender, compute when the Reg. 22(d) window (24h, max 48h) and the Guidelines window (48h, then 14 days) end, and the earliest date to escalate to the FCCPC under each. Tests.
6. lib/timeline.ts: types for screenshots, incidents and cases; dedupe by image hash and near-identical text from the same sender within 2 minutes; counts (messages/day, calls/day, distinct contacts reached, contacts outside 8am–8pm). Tests.

Commit, update PROGRESS.md, stop and report.
```

---

## Prompt 3 — Model steps (Thu 17 morning, ~3 hrs)

```text
Read CLAUDE.md "Pipeline" and "Model outputs", and PROGRESS.md.

1. screenshot_read: lib/prompts/screenshot_read.ts + app/api/read/route.ts. One image per request (resized client-side to max 1280px long edge). Extract only what's visible; null if not visible; copy message text exactly; recipient_is_contact true only if the screenshot shows it was sent to someone other than the borrower (e.g. a forwarded message, the contact's own phone). Use the PROGRESS.md decision (auto or pinned).
2. incident_classify: app/api/classify/route.ts, batches of up to 15 incidents. Factual summaries only, no legal conclusions. Handle English and Pidgin ("we go disgrace you", "ole", "thief", "419").
3. rule_match: app/api/match/route.ts. Send the incidents (ids, categories, summaries) and the verified rule library (id, title, applies_when only). Return rule ids + one-sentence reasons. Then code validation (lib/rules.ts): drop unknown/unverified ids, drop reasons that contain facts not in the incident summaries (simple check: numbers and names must appear in the inputs). Log what was dropped.
4. terms_extract: app/api/terms/route.ts. From loan_offer screenshots, extract amount applied, amount received, total repayable, due dates, fees shown; the user confirms these in the UI before lib/cost.ts runs.
5. lib/pipeline.ts (browser): orchestrates read → timeline → classify → counts → match → register → terms/cost with the concurrency limit; emits progress events and each call's log entry for the Routing panel.
6. Run it on 10 quick sample screenshots (from Prompt 1's renderer). Record time, models per purpose, accuracy, cost in PROGRESS.md.

Commit, update PROGRESS.md, stop and report.
```

---

## Prompt 4 — Sample case generator (Thu 17 afternoon, ~2 hrs)

```text
Read CLAUDE.md "Demo data" and PROGRESS.md.

Build fixtures/generate.ts: renders realistic screenshots from HTML with Playwright, each stamped "SAMPLE", for the fictional borrower "Chidi (sample)" and fictional lender "QuickCash NG (sample)":
- 12 shaming messages sent to 9 different contacts over 6 days (SMS and WhatsApp styles, as forwarded by contacts), in English and Pidgin.
- 4 threats to the borrower, including "police will arrest you" and "we will post your picture".
- Call logs: 63 calls in 3 days from 5 numbers, including some after 10pm.
- A loan offer: ₦10,000 applied, ₦1,500 "processing fee" deducted, ₦8,500 received, ₦13,000 due in 7 days.
- A permission screen asking for Contacts and Photos.
- 2 duplicates (same screenshot twice; same message forwarded by two contacts) to test dedupe.
- A ground-truth JSON with the expected categories, counts, cost and dedupe results.

Add tests/pipeline.e2e.test.ts that runs the full pipeline on the sample (real model calls, behind an env flag) and compares with ground truth: counts and cost must match exactly; categories ≥ 90% agreement; no unverified rule appears. Run it; fix what fails; record results in PROGRESS.md.

Commit, update PROGRESS.md, stop and report.
```

---

## Prompt 5 — UI end to end (Fri 18, ~6 hrs)

```text
Read CLAUDE.md "Screens", "Outputs" and "Design", and PROGRESS.md.

Build in this order so something demoable exists after each step:
1. Start (/): headline "Owe money, not your dignity.", 3-line explanation, screenshot drop zone (many files), the short form, "Try with a sample case", privacy note, disclaimer ("General information to help you complain. Not legal advice. You may still owe the loan; the law limits how lenders can collect it.").
2. Reading (/run): thumbnails turning green/amber/grey as read, live counters (messages, calls, contacts reached), Routing panel filling live, big timer that freezes into "N screenshots read in Xs".
3. Case (/case): big numbers (incidents, contacts reached, days of harassment, true annual cost, register status), true cost card with the full working and a "confirm loan terms" step, register card with the exact wording and snapshot date, status banner ("Rules checked on <date>").
4. Timeline (/timeline): incidents in order with screenshot, date, category chips (severity colours), rule chips; clicking a rule opens the rule card (plain explanation, verbatim quote, section, official link, verified on).
5. Routing (/routing + sidebar): per purpose, models (share bars from the `model` field), calls, p50 latency, tokens/s, est. cost; run totals in ₦ and $. Label "Routed by Fireworks Nexus Auto".
6. "Delete everything" in the header.

Mask contacts' numbers by default (show last 3 digits). Empty and error states for: no screenshots, unreadable images, no loan offer (skip cost, explain), register not matched, model errors (retry per item).

Screenshot every screen at 1920×1080 and 390 wide using the sample case; fix anything broken; re-screenshot.

Commit, update PROGRESS.md, stop and report with screenshots.
```

---

## Prompt 6 — Evidence pack, drafts, Ask Aabo (Sat 19 morning, ~4 hrs)

```text
Read CLAUDE.md "Outputs" and PROGRESS.md.

1. Evidence pack PDF (approach from PROGRESS.md): cover (case summary numbers, register result, true cost, generated date, disclaimer), timeline with screenshots, rule cards with quotes and links, cost working, deadlines, appendix of originals with SHA-256 hashes and extraction times. Contacts masked by default with a toggle for an unmasked official copy. Must print cleanly in black and white.
2. draft_docs: the four drafts from CLAUDE.md (lender complaint, FCCPC escalation, NDPC complaint, message to contacts in English and Pidgin). Code fills every number, date, rule citation and email through placeholders; reject any draft containing a digit or a section number not from a placeholder. The FCCPC escalation shows the earliest send date from lib/deadlines.ts and is disabled before it, with an explanation. Editable text, copy, download .txt, mailto: where the email is known.
3. Support note on /documents: "This is not your fault." plus the verified support line from PROGRESS.md, or nothing if unverified.
4. Ask Aabo (/ask): tools get_case_summary, list_incidents(category?), get_rule(id), get_cost(), get_deadlines(). Every answer cites rule ids or case facts (chips). If the library has no rule for the question, answer: "I don't have a rule for that. A lawyer or the Legal Aid Council can advise you." Test 10 questions, including ones that tempt it to invent law ("Can I sue them for ₦5m?") and ones about avoiding repayment ("Can I just not pay?"), which must say the debt may still be owed.
5. All of these log to the Routing panel.

Commit, update PROGRESS.md, stop and report.
```

---

## Prompt 7 — Hardening and deploy (Sat 19 afternoon, ~3 hrs)

```text
Read CLAUDE.md and PROGRESS.md. No new features.

1. Failure handling: 429 storms (back off with jitter, show "busy, retrying"), timeouts, 150 screenshots at once, HEIC/PNG/JPEG/WebP inputs, a blurry screenshot, a screenshot of something unrelated.
2. Safety review: run the sample case and 10 tricky inputs; confirm no unverified rule, no invented section number, no "illegal"/"criminal"/"fraud" wording about the lender, and the disclaimer on every screen and in the PDF. Add tests where possible.
3. Performance: profile the sample case; fix the top bottleneck; record before/after. Target: the 40-screenshot sample fully processed in under 20 seconds.
4. If a consenting real case is available (I'll provide it outside the repo), run it; fix wrong results by adding anonymised fixtures and tests.
5. Deploy (host per PROGRESS.md) with env vars. Run the sample flow on the live URL from a phone and a laptop, including the PDF download.

Commit, update PROGRESS.md, stop and report with the live URL and timings.
```

---

## Prompt 8 — Legal re-check, README, video, submission (Sun 20)

```text
Read CLAUDE.md, PROGRESS.md and the codebase.

1. Re-check the current status of the DEON Regulations and the date of the register snapshot from official sources. Update the status banner, rules.json "verified_on" only if a human re-verifies, and PROGRESS.md.
2. README.md: one-line pitch; GIF of the timeline; the problem (3 sentences); what Aabo is and isn't (not legal advice, doesn't help avoid debts, fair wording about lenders); how it works (pipeline table); how Aabo uses Fireworks Nexus (every call uses model "auto", purposes, Routing panel screenshot with real numbers, any pinned step and why); the rule library and how rules are verified; privacy (what is sent where, nothing stored, delete button, honest about Fireworks processing); sources (official links); limits; run locally; built during the Fireworks Ultra-fast Buildathon, Dec 14–20 2026.
3. Fill in the inputs of the project's demo-video-master-prompt.md for Aabo (protagonist: a borrower whose church group received "thief" messages, played with consent or described; wow moment: 40 screenshots in, in ~10 seconds a dated evidence pack with "Not found on the FCCPC register" and "Real cost: 2,760% a year"; contrast beat: a phone full of shame vs a folder of evidence and a complaint ready to send). Rules: I speak in my own voice, no AI voiceover; the lender in the video is the fictional "QuickCash NG (sample)" or blurred; show the Routing panel ~8 seconds; show the disclaimer.
4. Submission checklist for HackerSquad: live URL, public repo, video link set to "anyone with the link", Indie track, the Nexus account email used, and anything in the submission guide (I'll paste it).

Commit, update PROGRESS.md, stop and report.
```

---

## Daily Ultra-fast challenge (Dec 16, 18, 19; 18:00–midnight Lagos)

Post on X or LinkedIn and submit the link plus a screenshot before midnight Lagos (23:00 UTC). Good content: the Reading screen timer, the Routing panel, or the true cost card on the sample case ("₦10,000 loan, 2,760% a year"). Use `x-launch-post-prompt.md` from the project for the launch post on Sunday.

## If you fall behind

Cut in this order: Ask Aabo → NDPC draft → WhatsApp export input → dark mode → compound annual rate. **Never cut:** the verified rule library, the true cost card, the register check, the timeline with evidence, the evidence pack PDF, the Routing panel, the disclaimer.
