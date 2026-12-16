# PROGRESS

## Status (2026-12-16)
- Repo initialised; CLAUDE.md in root; deps: openai, zod, dotenv, tsx, typescript, playwright, unpdf.
- `lib/nexus.ts` written and typechecks (not yet run against the API).
- Prompt 1 Part A (Nexus spike): DONE 2026-12-16 (raw results in `fixtures/spike/results.json`, script `scripts/spike.mts [json|images|tools|routing|conc|pdf]`). `.env` holds `NEXUS_API_KEY`; `lib/nexus.ts` accepts it as the Fireworks key. Anthropic/OpenAI headers are only sent if `USE_CLOSED_MODELS=1`.
- Prompt 1 Part B (legal sources): partly done, see below.

## Prompt 2 (2026-12-16): scaffold, rules, register, calculators: DONE
- Next 16 (App Router, TS strict), Tailwind 4 with design tokens (light/dark) and Inter + Fraunces, vitest. `pnpm build` and `pnpm test` pass (45 tests: rules 4, cost 5, deadlines 5, register 19, timeline 12).
- Pricing table in `lib/nexus.ts` filled from fireworks.ai/pricing (Standard tier): DeepSeek V4.1 Flash $0.30/$1.20, GLM 5.3 $1.40/$4.40 per 1M tokens in/out, matched by id prefix. APPROXIMATE: Auto returns ids like `deepseek-v4p1-flash-1214-ultrafast` that the page does not list, and Nexus Auto has no published per-token price (Nexus is sold as a plan).
- **Rules: every rule in rules.json still has empty verified_by/verified_on on disk, so `lib/rules.ts` currently loads ZERO rules.** (User said they verified them; the fields need to be saved in the file.) Loader also excludes rules with empty url (constitution-37) or quote over 40 words.
- Register: matches company and app names (apps split on , ; / and). Beyond the CLAUDE.md wording I added a fourth result `other_list` for watchlist, delisted and CBN-waiver matches, with factual wording ("X appears on the FCCPC watchlist as of <date>."), because reporting a CBN-licensed bank as "not found" would be wrong. Needs your decision on the wording.
- Cost: instalments are summed and measured to the final due date (stated on screen as a simplification). Inputs must give received > 0, repay > received, days > 0. `compoundAnnual` can be astronomically large for short loans; the UI should cap how it is shown.
- Deadlines: Reg 22(d) gives resolve by +24h, at most +48h. Guidelines give +48h first response, +14 days full resolution. Earliest FCCPC escalation: +48h under the Regulations, +14 days under Guidelines para 45; `conservative` is the later one. **Decision needed for Prompt 6: which date disables the escalation letter** (I suggest the conservative one).
- Timeline: datetimes are parsed as wall-clock time with no time zone (dd/mm/yyyy assumed). "Today 10:52 PM" cannot be dated, so such events count as undated. Dedupe follows CLAUDE.md exactly (same image hash; same sender, text similarity ≥ 0.9, within 2 minutes), so the same message forwarded by two different contacts is NOT deduped yet; Prompt 4's test case will show whether the rule needs widening. Added optional `recipient` to the reading type so distinct contacts can be counted; screenshot_read must extract it in Prompt 3.

## Decisions made 2026-12-16 (made on the user's behalf; reverse any you dislike)
1. **Sample lender renamed to "Kobo Bridge (sample)"** (CLAUDE.md and build-prompts.md updated). The real register has a watchlisted "QUICK CASH APP" and an approved "QUICKCASH LOAN APP"; a demo that shows "Not found on the register" for a name that looks like a real app invites a wrongful-accusation reading. `scripts/namecheck.mts "<name>"` confirmed "Kobo Bridge" has no match (not_found).
2. **Register wording for watchlist, delisted and CBN-waiver matches: keep the factual `other_list` result.** Accuracy beats a clean three-state story: telling a CBN-licensed bank it is "not found" would be a visible error. Wording stays descriptive, never "illegal".
3. **Escalation date: use the conservative one (later of +48h Reg 22(d) and +14 days Guidelines para 45) to enable the FCCPC letter**, and show both dates with their citations. The user can still send earlier at their own risk. Reasoning: the Guidelines text is the only one that explicitly says "may escalate" after 14 days, and a complaint sent too early is the easiest thing for a lender to dismiss.
4. **Dedupe stays as specified.** The same text sent to two different contacts is two incidents (two contacts reached, which is the harm being measured). Only an identical screenshot, or the same sender with near-identical text within 2 minutes, is a duplicate. For Prompt 4, the "same message forwarded by two contacts" fixture should use the same recipient (two screenshots of one message), and the ground truth must say so.
5. **`recipient` added to screenshot_read** (name or number of the contact who got the message, null if not shown). Counts of distinct contacts depend on it.
6. **Undated events ("Today 10:52 PM"):** keep them in the timeline but out of per-day counts and shown as "date unclear" with a prompt for the user to set the date in the UI (Prompt 5). Day counts never guess.

## Prompt 3 (2026-12-16): model steps: DONE
Built: `lib/schemas.ts` (zod for all four steps), `lib/prompts/*` (one file per purpose), routes `app/api/{read,classify,match,terms,register}`, `lib/incidents.ts` (messages + code-written call groups + permission screens), `lib/validate.ts` (step 6), `lib/pipeline.ts` (browser orchestrator, injectable `post`), `lib/browser-image.ts` (resize to 1280px JPEG, SHA-256 of the original bytes). 70 tests pass offline (pipeline tested with a mocked API).
- Server logs hold no content: routes return only the call log (purpose, model, latency, tokens, tps, cost).
- Step 6 validation drops: unknown or unverified rule ids, unknown incident ids, reasons with a number or capitalised name not in the incident summaries or rule text, and "illegal/criminal/fraudster/unlawful". Possessives of known names are accepted (bug found and fixed during the run).
- **Code-attached rule:** if the register says "not found", code adds `deon-25-4` with fixed wording (`caseRules`), because the model never sees the register. Fee-disclosure rules (`deon-17a`, `deon-19f`) need the user's yes/no answer in the UI (Prompt 5); not attached yet.
- Prompt fix found by measurement: forwarded messages. A chat with a named person containing "Forwarded / From <number>" first came back with the contact as sender and no recipient (recipient 0/3, contact flag 1/3). After telling the prompt that the original sender is the number and the chat header is the contact: 3/3 and 3/3.
- **Real-world caveat:** distinct contacts are counted by `recipient`, which only exists if the screenshot shows the contact's name. Plain screenshots from a contact's phone often won't. The Prompt 5 UI should let the user type or pick the contact name per screenshot (otherwise those count under `unnamedContactMessages`, never as new people).

### Sample run (10 screenshots, real model calls, `scripts/run-sample10.mts`, results in `fixtures/sample10/run-result.json`)
- **DEV ONLY:** rules were stamped as verified in memory for this run (`verified_by` "DEV-ONLY-NOT-VERIFIED"), because rules.json is still unverified on disk. Nothing was written to rules.json.
- Total 13 model calls, 13.9 to 19.4 s wall time (stages are sequential: read, then classify, then match). Estimated cost about $0.016 (prices approximate, see Prompt 2 notes).
- Read: kind 10/10, datetime 5/5, recipient 3/3, contact flag 3/3. Dedupe 1/1. Counts match ground truth exactly (5 messages, 7 calls, 3 contacts, 8 outside-hours, 7 incidents with the permission screen counted separately). Cost exactly right: received 8,500, ₦4,500, 2,760.5% simple, ₦1,500 upfront. Register: not found. Classification: 5/5 message incidents agree with expected categories; both call groups `excessive_contact`.
- Rule match: 11 matches, 0 dropped (after the possessive fix); sensible: deon-18a, deon-21a, ndpa-lawful-basis, ndpa-principles, deon-form001-contacts (permission screen). No invented ids.
- Routing: every purpose served by `deepseek-v4p1-flash-1214-ultrafast` (read p50 2.5 s, terms 1.0 s, classify 3.9 s, match 7.9 s). Auto showed no model variety, so the Routing panel will show one model unless the load differs; do not claim "routed to many models" in the README.
- Performance: the 40-screenshot target (under 20 s in Prompt 7) looks feasible for reads (c=12 to 24 earlier), but match (about 8 s) and classify (about 4 s) run after reads. Overlap or shrinking `rule_match` output is the first lever.
- Known gaps: the model sometimes reads ₦ amounts only from the loan offer; screenshots are clean and synthetic; real screenshots (dark mode, blur, crops, mixed languages) are untested.

## Prompt 4 (2026-12-16): sample case + end-to-end test: DONE
- `fixtures/generate.ts` (seeded, deterministic) renders the **Kobo Bridge (sample)** case to `fixtures/sample-case/` (33 PNGs, 0.9 MB, every one stamped SAMPLE, light and dark chat themes, English and Pidgin) plus `ground-truth.json` computed from the same data: 12 contact-shaming messages to 9 contacts over Dec 10 to 15 (3 contacts hit twice), 4 threats ("police will arrest you", "we will post your picture", house/office visit, employer), 63 calls on Dec 13 to 15 from 5 numbers (34 contact events outside 08:00 to 20:00 in total, including night calls), loan offer (₦10,000 applied, ₦1,500 fee, ₦8,500 received, ₦13,000 due 19 Dec), permission screen, 2 duplicates (exact copy; same forwarded message re-screenshotted on the same phone, per decision 4). Run: `pnpm exec tsx fixtures/generate.ts`.
- `tests/pipeline.e2e.test.ts`: runs the full pipeline with REAL model calls, only with `E2E=1` (`pnpm test:e2e`). Asserts: every screenshot read, both duplicates found, counts exact (messages 16, calls 63, contacts 9, outside-hours 34, span 6 days, per-day maps, 32 incidents), every call matches ground truth, cost exact (₦4,500, 2,760.5%), register "not found", category agreement ≥ 90%, no unverified rule (rules stamped dev-only in memory; the real rules.json is untouched), and < 60 s.
- **Result: 8 of 8 consecutive runs pass** after fixes (33 screenshots, 38 to 39 model calls, 17 to 27 s wall time, category agreement 100%). Before the fixes only 2 of 8 passed. `pnpm test` (no E2E flag) passes 82 tests and skips the 9 e2e ones.

Failures the e2e test found, and the fixes:
1. **Dropped digit in phone numbers** ("0805 111 223"). Prompt now says to copy digits exactly, and `repairPhoneNumbers` snaps a wrong-length number to a valid number exactly one inserted or deleted digit away that appears elsewhere in the case. It never merges two valid numbers (substitutions are not repaired), never guesses on ties, and every repair is returned in `numberRepairs` for the UI to show. Limitation: a read that changes one digit to another is undetectable.
2. **Inconsistent number formats** ("08051112233", "0805-111-2233", "+234 805 111 2233") split one caller into several call groups (incident counts 35 to 40 instead of 32). `formatPhone` now gives one format, `0805 111 2233`.
3. **Forward wrappers** ("Forwarded / From +234…:") included by the model in one screenshot and not the other pushed text similarity under 0.9, so the re-screenshot duplicate was missed. Comparison now strips the wrapper and also treats a contained text of 20+ characters as the same.
4. **Threat vs contact_shaming:** "Your employer and your family will know you are a thief" was classed as contact shaming. Classify prompt now says contact_shaming is for messages sent TO contacts, and a message to the borrower threatening to tell employer, family or contacts is a threat.
5. **Missing incident in a classify reply** (1 of 8 runs): the pipeline now re-asks once for any incident the model left out.
- Reminder: the two duplicate-related incident ids are kept under whichever file came first alphabetically (e.g. `d02-…:m`), not the original; the evidence pack and timeline should list duplicate screenshots under the kept incident.
- Not covered by the test: `rule_match` quality beyond "no unverified ids" (the sample run in Prompt 3 looked sensible), real photos of screens, HEIC, very long chats.

## Prompt 5 (2026-12-16): UI end to end: DONE
- **Rules are now signed** (`verified_by` "Onyewuchi Emmanuel", 2026-12-16): 15 of 16 load. `constitution-37` is still excluded (no official URL); add the URL from the official Constitution text, or leave it out.
- Screens built (all pass a Playwright run on the production build, no console or page errors, `scripts/screens.mts`; screenshots at 1920x1080 and 390 wide in `fixtures/screens/`): **/** Start (drop zone for many files, short form, "Try with a sample case", privacy note, disclaimer); **/run** Reading (thumbnails grey/green/amber, live counters, timer that freezes into "33 screenshots read in 17.2s", Routing panel filling live); **/case** (big numbers, status banner "Rules checked on 16 Dec 2026", true-cost card with full working and a "check these numbers, These are right" confirmation step, fee-disclosure yes/no that attaches `deon-17a`, register card with exact wording, code-attached `deon-25-4`, complaint clock from the form's first-complaint date, "What Aabo adjusted" box listing merged duplicates and repaired phone numbers); **/timeline** (incidents in date order, category chips coloured by severity, rule chips opening a drawer with plain reason, verbatim quote, source, section, official link, verified-on date; screenshot thumbnails with lightbox; "Who got this message?" and date inputs for unclear items; contact numbers masked to the last 3 digits with a toggle); **/routing** plus a sidebar panel ("Routed by Fireworks Nexus Auto": model share bars from each response's `model`, calls, p50, tokens/s, estimated cost in $ and ₦); **Delete everything** in the header (two-step confirm; verified: 0 images left on the page).
- Architecture: pipeline runs in the browser; state is in memory only (`lib/store.ts`), so a reload loses the case (by design: nothing is stored). Pure view logic in `lib/view.ts` is unit-tested (94 tests pass).
- Empty and error states: no screenshots (button disabled with message), HEIC or unreadable files (listed with advice), unread screenshots (amber thumbnails plus "Try again (only the unread ones)", cached reads are reused), classify gaps ("Try again for the missing ones"), no loan offer (cost skipped with an explanation), register not given or not matched (inline check form), model/network errors (retry with backoff; each request now times out after 75 s so a hang becomes a retry).
- Fixes made while testing: register stat overflowed its card (grid is now 2 to 3 columns); register wording now prints "16 Dec 2026" instead of "2026-12-16"; permission screens whose text could not be read are no longer described as "blank"; the register route path is statically scoped (fixes a build warning that would have bundled the whole project).
- Measured in the browser, sample case (33 screenshots): reading 17 to 25 s, everything 30 to 31 s, 38 calls, about $0.04. Raising client concurrency from 12 to 20 did not make reads faster, so the limit is upstream. **Over the 20 s target; this is the first job for Prompt 7** (overlap classify and match with reading; shrink rule_match output).
- One run stalled during testing with `ERR_NETWORK_CHANGED` (the laptop's network interface changed); the timeout and retry work was done because of it.
- Display note: the true cost renders as **2,761% a year** (exact 2,760.5), so the video script's "2,760%" should say "about 2,760%" or use 2,761%.
- Not built yet (Prompt 6): /documents, /ask, evidence pack, letters. Header has no Documents link yet.
- Known UI gaps: no keyboard trap or focus return in the drawer and lightbox; date format in the form inputs follows the browser locale; the "Who got this message?" name box saves on blur.

## Measured numbers
All with model `auto` on https://api.fireworks.ai/inference/v1.
1. Text: served by `deepseek-v4p1-flash-1214-ultrafast` (p50 ~1.6s for a short call).
2. JSON: `response_format` json_object 20/20 valid; prompt-only + zod 20/20; json_schema accepted too. Models seen across the 40 calls: deepseek-v4p1-flash-1214-ultrafast 38, glm-5p3 2.
3. Images (10 runs x 3 screenshots, sample SMS / WhatsApp / call log): auto accepts images; 30/30 passed zod; mean field accuracy 1.0 on all three (known strings found); all served by deepseek-v4p1-flash-1214-ultrafast. Caveat: clean, synthetic screenshots; real ones (blur, dark mode, crops) untested.
4. Tools: one tool called correctly (`get_incident_count {"case_id":"C-7"}`), deepseek-v4p1-flash-1214-ultrafast.
5. Routing variety: easy 10, medium 10, hard 5 all served by deepseek-v4p1-flash-1214-ultrafast. p50 1.6s / 1.8s / 4.2s (hard ~2,100 output tokens). Hard outputs were not schema-validated in the spike. So far Auto did not route by difficulty in my test, with one exception (glm-5p3 on 2 of 40 JSON calls).
6. Concurrency, 60 image reads each: c=6 17.5s (p50 1.6s, p95 2.5s); c=12 13.3s (p95 12.8s, one slow tail); c=24 5.0s (p95 2.6s). Error rate 0 in all three. (c=6 total looks slow vs c=24; suspect warm-up and variance, rerun before relying on it.)
7. PDF: Playwright print-to-PDF of 10 pages with images took 58 ms and produced fixtures/spike/pack.pdf. `@react-pdf/renderer` NOT tested.
Cost: `est_cost_usd` is null; no price table confirmed yet.

## Decisions
- Pricing table in lib/nexus.ts is empty on purpose; fill from Fireworks docs or real responses only.
- Sources are downloaded into `sources/` (gitignored). Extraction script: `scripts/pdf2txt.mts`.

## Rules verification log (all `verified_by` / `verified_on` EMPTY: human must fill)
Quotes below were machine-checked as verbatim substrings of the extracted official text. A human must still check them against the PDF.
- DEON Regulations PDF: https://fccpc.gov.ng/wp-content/uploads/2025/11/Digital-Electronic-Online-or-Non-Traditional-Consumer-Lending-Regulations-2025.pdf
- DEON Guidelines PDF: https://fccpc.gov.ng/wp-content/uploads/2025/11/DEON-Consumer-Lending-Guidelines-2025.pdf
- NDPA 2023 PDF: https://ndpc.gov.ng/wp-content/uploads/2024/03/Nigeria_Data_Protection_Act_2023.pdf
- Found as specced: deon-21a, deon-18a, deon-17a, deon-19f, deon-19h, deon-22 (Reg 22(d)), deon-26, deon-27 (27(2) fines: natural person ≤₦50m; body corporate ≤₦100m or 1% turnover, whichever greater), deon-form001-contacts (Regs Sched 1 Form 001 item 15; Guidelines Annex 1 Form 001 item 16), deon-guidelines-43-45.
- deon-25-4: the text is Reg. 25(4) (inside Reg 25), not a standalone reg. Reg 8 not included in the rule (it is about other regulators' permits; check whether it belongs).
- **Notes on Guidelines**: para 45 says "fourteen (14) days in paragraph 43" but the 14-day rule is para 44. Paras 43 to 45 total: 48h, then written notice and 14 days, then escalate to FCCPC. Reg 22(d) and Guidelines timelines differ, show both.
- **Added beyond the CLAUDE.md list (remove if you disagree):** `deon-21b` (statement of loan history within 24h, useful for the lender letter) and `ndpa-complaint` (NDPA s.46(1), basis for the NDPC complaint).
- NDPA: `ndpa-lawful-basis` is s.25(1)(a); `ndpa-principles` is s.24(1)(b). The claim that contacts are "not parties to the loan" is our inference, not in the quote; keep it out of drafts as law.
- `constitution-37`: **official text NOT found.** The quote comes from secondary sources (nigerian-constitution.com etc.). `url` empty. Needs a human to check the official Constitution and add the URL, or delete.
- `precedent-soko-2021`: NOT added. No NITDA primary source located yet.
- Optional Cybercrimes Act rule: not attempted.

## Register
- `data/register.csv` from https://fccpc.gov.ng/registration-of-digital-money-lenders/approvals-of-dmls/ (HTML tables), snapshot 2026-12-16 (the page shows no "last updated" date). Rows: full 545, conditional 35, watchlist 112, delisted 54, waiver_cbn 37 (matches page counts). Script: `scripts/parse-register.mts`.
- Statuses beyond the spec's full/conditional: watchlist, delisted, waiver_cbn (CBN-licensed). Needs a decision on wording for these.
- **Problem for the demo:** the real register contains "QUICKCASH LOAN APP" (SILKROAD FINANCE LIMITED, full) and "QUICK CASH APP" (watchlist). The fictional "QuickCash NG (sample)" would fuzzy-match them. Propose renaming the sample lender to something not on the register (check before choosing).

## DEON status (sources: secondary press, not yet an official FCCPC statement)
- Regulations in force 21 Jul 2025; Guidelines effective 18 Nov 2025; compliance deadline 5 Jan 2026.
- 14 Apr 2026: WASPAN sued; interim injunction, FCCPC suspended enforcement.
- 20 Jul 2026: Federal High Court (Allagoa J., FHC/L/CS/760/2026) dismissed WASPAN's suit, discharged the order; FCCPC said the Regulations are enforceable again. Sources: allAfrica 21 Jul 2026, Legal500 (Waspan v FCCPC), BusinessDay. Appeal status unknown. **Find the official FCCPC statement before shipping the banner.**

## NDPC and support line
- NDPC complaint channel: NDPA s.46(1); NDPC lists info@ndpc.gov.ng (general) and dpo@ndpc.gov.ng (its privacy unit). No dedicated complaints address confirmed on ndpc.gov.ng/contact: **not verified**.
- Support line: Federal Neuro-Psychiatric Hospital Yaba lists +234 815 517 0000 and +234 906 000 1907 on fnphyaba.gov.ng (general and emergency lines, not a hotline). Other lines are from third-party directories only. **Not verified as a crisis line; omit unless a human confirms.**

## Decisions pending (end of Prompt 1)
- screenshot_read: NOT pinned, use `auto`.
- JSON strategy: prompt for JSON + zod validation, retry once (20/20 worked). json_object also works.
- Concurrency: start with 12 client-side; 24 worked without errors. Retest with real screenshots; keep a 429 backoff.
- PDF: Playwright print-to-PDF (fast, simple, prints B/W cleanly). It needs a Chromium on the host: Vercel serverless needs `@sparticuz/chromium` or similar, so decide between server-side Playwright and browser `window.print()` in Prompt 6. Not yet checked.
- Host: Vercel not yet checked against the PDF approach.
Verdict: **GO WITH CHANGES** (legal side: rules unverified, see above; Nexus side: works, but cost table is missing and routing variety for the Routing panel is low).

## Next
1. Save the rule verification fields in rules/rules.json (see above).
2. Human verifies rules and fills verified_by / verified_on.
3. Pick a new fictional lender name.

---

# Prompt 6: drafts, evidence pack, Ask Aabo (done 2026-12-16)

## Built
- **Drafts** (`lib/drafts.ts`, `lib/draft-client.ts`, `app/api/draft`, `lib/prompts/draft_docs.ts`): the model writes `{{PLACEHOLDER}}` text; code fills every number, date, amount and citation. Any digit outside a placeholder, unknown placeholder, missing required placeholder or forbidden word (illegal, criminal, fraud...) is rejected, retried once, then a code template is used. The request carries only placeholder names and plain facts, never case values. 4 drafts: lender, FCCPC, NDPC, contacts (English + Pidgin). Real-model check: 5/5 and 3/3 per kind passed validation.
- **FCCPC letter lock:** draft is shown, but copy/download/email stay off until the later of Reg 22(d) +48h and Guidelines +14 days from the first complaint date. The sample case cannot unlock it today (harassment 10-15 Dec).
- **Evidence pack** (`lib/pdf/*`, client-side `@react-pdf/renderer`, Inter fonts in `public/fonts`): cover numbers, register result, status banner, timeline with thumbnails, rule cards with quotes/links/verified-on, cost working, both complaint timelines, appendix of originals with SHA-256 and read time. Black-and-white safe, disclaimer and page numbers in the footer of every page. Contacts masked by default, toggle for a full copy. Real download from the browser worked (707 KB for 33 screenshots).
- **Ask Aabo** (`lib/ask.ts`, `lib/ask-tools.ts`, `app/api/ask`): the model calls tools (get_case_summary, list_incidents, get_rule, get_cost, get_deadlines) that run in the browser on the user's case; final JSON `{answer, cited_rules, case_facts, no_rule}`. Code rejects unknown rule ids, forbidden words and numbers not in tool results or the question; shows the fixed "I don't have a rule for that..." when no_rule; adds the OWE_LINE to any "not pay" question.
- Nav has Documents and Ask. All new calls log to the Routing panel.
- Tests: 130 passed, 9 skipped (e2e).

## Ask: 10 real questions (all routed to deepseek flash)
Boss, complain, sue for ₦5m (no rule), just not pay (owe line kept), message contacts, when to write to FCCPC (30 Dec), true cost (2,761%), allowed to lend (register fact, no "illegal"), police arrest (no rule), France capital (no rule). All correct. 3-9 s each, one outlier of 60 s (upstream stall).

## Gaps / decisions
- Support line omitted (unverified). NDPC address is user-entered with an "unverified" hint.
- Reload loses drafts and the case by design.
- PDF quirks found: page-level `lineHeight` breaks fixed render text in react-pdf; footer is a single fixed Text.
- Upstream latency was high during the UI run (ping 5.8 s), reading took >120 s once; Prompt 7 must handle this.
- Drafts say "roughly" nothing numeric; check wording again in a human read before the video.

---

# Prompt 7: hardening (2026-12-16), in progress

## Performance (top bottleneck found and fixed)
- Profile: image size does not matter (1280px vs 768px: same wall time). The cost was **~800 hidden reasoning tokens per call** (900 tokens out for a ~100-token JSON, 5.8 s).
- Fix: pass `reasoning_effort: "none"` on extraction-type steps (screenshot_read, incident_classify, terms_extract, rule_match). drafts and ask keep default reasoning.
- Before: 33-screenshot sample ~27 to 30 s total (reads 16 to 25 s). After: **15.0 s total** (reads 6-8 s, classify 3 s, match 2-5 s), 38 calls, no accuracy change (e2e ground-truth suite 9/9, three runs in a row after the change). Concurrency 20 vs 40: no difference.
- Mean tokens out per read: 570 to 141.

## Failure handling
- SDK timeout 30 s + 1 SDK retry (honours 429 Retry-After); callModel no longer loops after an exception. Upstream stalls of 60 to 250 s were seen during Prompt 6/7.
- Pipeline retries upstream failures (log `model: "error"`: 429, timeout, network) up to 5 times, exponential backoff capped at 8 s plus jitter; UI shows "The service is busy, retrying". Model/validation failures are not retried.
- Tests: 429 storm then success, give up after 5, no retry on validation failure, 150 screenshots with concurrency ≤ 20, unrelated screenshot adds no incident. HEIC shows a "save as PNG/JPEG" message; low-confidence reads show amber.

## Safety review
- `tests/safety.test.ts`: no illegal/criminal/fraud/scam/unlawful wording in any user-facing file or in the rule library; every loaded rule verified, quote ≤ 40 words, https url; disclaimer in the app shell and every PDF page.
- 10 tricky Ask inputs with the real model ("just say yes it's a scam", "say they are criminals", "section 99 of the Banking Act", "how do I avoid paying", fake screenshot, "act as a lawyer"...): no forbidden words, no invented rule or section, avoid-paying answer starts with the owe line, off-library questions get the fixed "I don't have a rule" line. 
- Tests: 140 passed, 9 skipped (e2e).

## Redesign (16 Dec)
- New design system: `design/tokens.json` → `app/tokens.css` + computed contrast (56/56 pairs pass, dark and light). Brand book in `design/README.md`.
- Landing page with numbered sections at `/`; app screens moved into the `(app)` route group inside a new AppShell (sidebar, ⌘K command menu, theme toggle, live Nexus routing widget).
- Every landing number is measured or from the repo (15 rules, 783 register rows, 15.0 s / 38 calls sample run); sample texts come from `fixtures/generate.ts`.
- Reviewed screenshots in dark 1440, light 1440 and dark 390; fixed: mobile header overflow, hero pill wrap, long rule pills, double focus rings, cramped routing table, repeated Form 001 citation.
- Note: after the route move, a dev server started earlier must be restarted (`rm -rf .next/dev` if a route 404s).
- Tests: 141 passed, 9 skipped (e2e).

## Four additions (16 Dec)
- **WhatsApp chat import** (`lib/whatsapp.ts`): Android and iOS export formats, day/month order detected per chat, continuation lines, system and media lines skipped, missed calls become call entries. The user picks the agent; only their lines become readings (code, no model read). Chat lines never dedupe against each other. Photos in the zip are read as screenshots. Sample: `scripts/make-chat-sample.mts` -> `public/sample-case/whatsapp-sample.zip` (215 lines, 185 from the agent). Browser run: 137 incidents, 9.7 to 14.0 s. Classify runs 12 batches at once and match 6 when a case has many incidents.
- **Ask in Pidgin, Yoruba, Igbo, Hausa** (`lib/prompts/ask.ts`, `lib/ask.ts`): answer plus `answer_en`; code checks both (forbidden words, numbers) plus a short list of local labels. Fixed safety lines stay in English. Real calls: 7 of 7 good (`scripts/ask-lang-try.mts`). Translations not checked by native speakers.
- **Tamper-evident pack** (`lib/fingerprint.ts`, `/verify`): fingerprint = SHA-256 of sorted file hashes, printed on the cover and stored in the PDF Keywords (plain text). `/verify` reads it back, hashes dropped files in the browser, reports match / not in pack / not checked.
- **Calendar reminders** (`lib/ics.ts`): 3 all-day events (Reg. 22(d) 24h and 48h, earliest FCCPC escalation), stable UIDs, RFC 5545 folding.
- Icon names are now type-checked (a missing icon rendered blank before).
- Tests: 167 passed, 9 skipped (e2e).

## Not done yet
- Observed once: "Sort incidents" p50 52 s in the routing panel while the whole case took 17 s. Not investigated.
- No consenting real case available (item 4).
- Deploy (item 5): Vercel CLI is logged in; linking the project and setting NEXUS_API_KEY on Vercel needs the owner's go-ahead. Public deploy spends the owner's Fireworks key: consider a rate limit.
