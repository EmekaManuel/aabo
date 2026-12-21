# Aabo

**Aabo turns a loan app's harassment into a dated, cited evidence pack and complaints ready to send, for borrowers in Nigeria.**

Aabo reads a borrower's screenshots, builds a timeline of who was contacted and when, checks the lender against the FCCPC (Federal Competition and Consumer Protection Commission) register, works out the loan's true yearly cost, and drafts complaints that cite verified rules. Every model call goes through Fireworks Nexus with `model: "auto"`. Status: live at https://aabo-virid.vercel.app, and the demo uses a fictional lender, "Kobo Bridge (sample)". No real victim's case has been used. *Ààbò* is Yoruba for protection.

| | |
|---|---|
| Live demo | https://aabo-virid.vercel.app |
| Demo video (In my voice) | https://youtu.be/pO_vqqoriWU |
| Repo | https://github.com/EmekaManuel/aabo |
| Sample case and its ground truth | [`fixtures/sample-case/`](fixtures/sample-case/) |
| Build log with every measurement | [`PROGRESS.md`](PROGRESS.md) |

Built for the **Fireworks Ultra-fast Buildathon** (HackerSquad, 14–20 Dec 2026), **Indie track**, solo entry. No other prizes entered.

**Contents:** [Problem](#the-problem) · [Result](#the-headline-result) · [What it does](#what-it-does) · [Check it yourself](#check-it-yourself) · [How it works](#how-it-works) · [Judging criteria](#indie-track-mapping) · [Proof](#proof) · [Run it](#run-it) · [Status](#status-what-is-real-and-what-is-not-yet) · [Limitations](#limitations) · [Layout](#layout) · [Disclosure](#disclosure)

Judging? Start at [Check it yourself](#check-it-yourself).

> General information to help you complain. Not legal advice. You may still owe the loan. The law limits how lenders can collect it.

## The problem

A borrower takes a ₦10,000 loan, gets ₦8,500 after an upfront fee, and owes ₦13,000 in 7 days. When the repayment is late, the app's recovery agents message people in the borrower's contacts calling them a thief, threaten arrest, and call dozens of times a day, often at night. The borrower usually doesn't know that Nigeria's 2025 digital lending rules (the DEON Regulations) and the Nigeria Data Protection Act cover this, what evidence to keep, who to complain to, or that the loan cost about 2,761% a year.

## The headline result

On the sample case (33 screenshots: 16 messages, 63 calls, 9 contacts reached over 6 days), Aabo produces the full case in **15.0 s with 38 model calls**, all through Nexus Auto (measured 16 Dec 2026 with `scripts/time-sample.mts`). The counts match a hand-written ground truth exactly: 32 incidents, 9 distinct contacts, 34 calls or texts outside 08:00–20:00, 2 duplicate screenshots merged, true cost ₦4,500 on ₦8,500 received (2,760.5% a year, simple rate).

The ground truth is in [`fixtures/sample-case/ground-truth.json`](fixtures/sample-case/ground-truth.json). The e2e test `tests/pipeline.e2e.test.ts` checks every number against it with real model calls. It passed 8 of 8 consecutive runs (see [PROGRESS.md, Prompt 4](PROGRESS.md)).

## What it does

| Who | What they can do |
|---|---|
| Borrower | Drop in screenshots (messages, call logs, loan offer, permission screen) and get a dated timeline, counts, the true cost and the register result |
| Borrower | Add the recovery agent's WhatsApp chat export (.zip). Code parses it in the browser; the agent's messages and missed calls go through the same classify and rule-match steps |
| Borrower | See which verified rules may apply to each incident, with the exact quote, section, official link and "verified on" date |
| Borrower | Download an evidence pack PDF (contacts' numbers masked by default) and four drafts: to the lender, the FCCPC, the NDPC (Nigeria Data Protection Commission), and a message to their contacts in English and Pidgin |
| Borrower | Ask questions ("Can they call my boss?", "Dem fit call my oga for work?") in English, Pidgin, Yoruba, Igbo or Hausa, and get answers that cite rule ids or say "I don't have a rule for that" |
| Borrower | Download calendar reminders (.ics) for the lender's 24-hour and 48-hour limits and the first day they can escalate to the FCCPC |
| Regulator, lawyer, anyone sent a pack | Drop the evidence pack PDF and the original files into `/verify` to check that nothing was changed after the pack was made (runs in the browser) |
| Judge / reviewer | See which model Nexus Auto chose for each step, with calls, p50 latency, tokens/s and estimated cost (`/routing`) |

## Check it yourself

No keys and no funds needed for steps 2–4.

1. **See a finished case.** Open https://aabo-virid.vercel.app and press "Try with a sample case". 33 screenshots are read, then `/case` shows 32 incidents, 9 contacts, 2,761% a year and "Not found on the FCCPC register as of 16 Dec 2026". `/routing` shows the model Nexus returned for each call.
2. **Don't trust our site: check the numbers yourself.** The cost is plain arithmetic you can redo: cost = ₦13,000 − ₦8,500 = ₦4,500; ₦4,500 ÷ ₦8,500 = 52.9% for 7 days; × 365 ÷ 7 ≈ 2,760.5% a year. The rule quotes can be checked against the official PDFs linked in each rule ([DEON Regulations](https://fccpc.gov.ng/wp-content/uploads/2025/11/Digital-Electronic-Online-or-Non-Traditional-Consumer-Lending-Regulations-2025.pdf), [DEON Guidelines](https://fccpc.gov.ng/wp-content/uploads/2025/11/DEON-Consumer-Lending-Guidelines-2025.pdf), [NDPA 2023](https://ndpc.gov.ng/wp-content/uploads/2024/03/Nigeria_Data_Protection_Act_2023.pdf)). The register snapshot comes from the [FCCPC approvals page](https://fccpc.gov.ng/registration-of-digital-money-lenders/approvals-of-dmls/).
3. **Watch it refuse.** These tests run offline:
   - `drops an unknown rule id (invented law)` and `drops an unverified rule id` in `tests/validate.test.ts`: the model cannot cite a rule that isn't in the verified library.
   - `rejects a digit outside a placeholder` in `tests/drafts.test.ts`: a draft letter with a number the model typed itself is rejected; numbers come only from code.
   - `rejects illegal, criminal and fraud wording` (`tests/drafts.test.ts`), `no user-facing file calls anyone illegal, criminal or fraudulent` (`tests/safety.test.ts`).
   - `rejects numbers that did not come from tools or the question` and `checks the English copy for forbidden words` in `tests/ask.test.ts`: an answer in Pidgin, Yoruba, Igbo or Hausa must come with an English copy, and code checks both.
   - `notices when someone edits the file list inside the PDF` in `tests/fingerprint.test.ts`, and live: open https://aabo-virid.vercel.app/verify, drop an evidence pack with one original file changed by a single byte, and it says "1 file doesn't match".
4. **Run it offline.**
   ```bash
   pnpm install
   pnpm test                                       # You should see "Tests  167 passed | 9 skipped (176)"
   pnpm exec tsx scripts/rules-status.mts          # You should see "loaded 15 ..." and constitution-37 excluded (url empty)
   pnpm exec tsx scripts/namecheck.mts "Kobo Bridge"   # You should see "Kobo Bridge        not_found"
   ```
   The 9 skipped tests are the e2e tests; they need a Fireworks key (see [Run it](#run-it)).

## How it works

```
 screenshots (browser)        lib/pipeline.ts runs in the browser, up to 20 at once
        |
        v
 [1] screenshot_read  --> /api/read --> Fireworks Nexus, model "auto"
        |
 [2] code: dedupe, phone-number repair, timeline, counts   (lib/timeline.ts)
        |
 [3] incident_classify --> Nexus   [5] rule_match --> Nexus (rule ids only)
        |                                 |
 [4] code: per-day counts,         [6] code: drop unknown/unverified ids,
     contacts, night calls              new facts, forbidden words
        |                                 |
 [7] code: register check     [8] terms_extract --> Nexus, then code: true cost
        \_________________________________/
                         |
 [9] draft_docs --> Nexus writes {{PLACEHOLDERS}}; code fills every number
[10] ask --> Nexus with tools over the case; code checks every citation
```

1. **Read.** Each screenshot is one request to `/api/read`, which calls Nexus Auto and validates the reply with zod (a TypeScript schema library). Retry once, otherwise the tile shows "Couldn't read". Prompts: `lib/prompts/screenshot_read.ts`.
2. **Build the timeline in code.** `lib/timeline.ts` merges duplicates (same image hash, or same sender with near-identical text within 2 minutes), normalises phone numbers and counts messages, calls, contacts and out-of-hours events.
3. **Classify and match.** The model labels each incident (`lib/prompts/incident_classify.ts`) and picks rule ids from the library (`lib/prompts/rule_match.ts`). `lib/validate.ts` drops any id that isn't in [`rules/rules.json`](rules/rules.json) or isn't signed as verified.
4. **Register and cost in code.** `lib/register.ts` fuzzy-matches the lender against [`data/register.csv`](data/register.csv) (783 rows). `lib/cost.ts` computes the true cost from terms the user confirms on screen.
5. **Drafts and evidence pack.** The model writes letters with placeholders such as `{{TRUE_ANNUAL}}` and `{{CONTACTS_REACHED}}`; `lib/drafts.ts` fills them and rejects stray digits. The PDF is built in the browser (`lib/pdf/`).
6. **Every call is logged** in `lib/nexus.ts`: purpose, the `model` field from the response, latency, tokens in/out, tokens/s and estimated cost. No content is logged.

## Indie track mapping

| Criterion (from the brief) | Evidence | Code |
|---|---|---|
| Uses Nexus (required) | All 6 model purposes call `https://api.fireworks.ai/inference/v1` with `model: "auto"`; the `/routing` screen shows the model Nexus returned per call | `lib/nexus.ts`, `components/RoutingPanel.tsx` |
| Uses Nexus well | Measured that hidden reasoning was the bottleneck and turned it off for extraction steps with `reasoning_effort: "none"`: 27–30 s to 15.0 s, tokens out per read 570 to 141, accuracy unchanged | `lib/nexus.ts`, [PROGRESS.md, Prompt 7](PROGRESS.md) |
| Originality | Evidence pack plus regulator-ready complaints for loan-app harassment in Nigeria, citing a verified rule library rather than model knowledge | `rules/rules.json`, `lib/validate.ts` |
| Ambition | 10-step pipeline, 6 model purposes, tool-calling Q&A in 5 languages, WhatsApp chat import, tamper-evident PDF with a public verify page, register of 783 lenders, two complaint timelines with calendar reminders | `lib/pipeline.ts`, `lib/ask.ts`, `lib/whatsapp.ts`, `lib/fingerprint.ts`, `lib/ics.ts`, `lib/pdf/` |
| Works end to end | e2e test against ground truth with real calls: 8 of 8 runs | `tests/pipeline.e2e.test.ts` |
| Refuses what it should | Unknown rule ids, unverified rules, typed digits in letters, accusatory wording, numbers not from tools: all rejected | `tests/validate.test.ts`, `tests/drafts.test.ts`, `tests/ask.test.ts`, `tests/safety.test.ts` |

What Nexus Auto actually did: across our runs it served almost every call with `deepseek-v4p1-flash-1214-ultrafast`, and a few with `glm-5p3` or `glm-5p3-flash`. We did not see it route by difficulty in our tests (PROGRESS.md, "Measured numbers"), so we don't claim that.

## Proof

| What | Result | Check it |
|---|---|---|
| Full sample case, after the speed fix | 15.0 s, 38 calls, reads 6–8 s, 16 Dec 2026 | `scripts/time-sample.mts` (needs a key) |
| Accuracy against ground truth | 8 of 8 consecutive e2e runs pass; category agreement 100% | `pnpm test:e2e` (needs a key) |
| Screenshot reading (spike) | 30 of 30 replies passed the schema; all known fields found | PROGRESS.md, "Measured numbers" |
| Concurrency (spike) | 60 image reads at 24 at once: 5.0 s, 0 errors | PROGRESS.md, "Measured numbers" |
| Ask Aabo, 10 tricky questions | No forbidden words, no invented sections; off-library questions get the fixed "I don't have a rule" line | `scripts/ask-tricky.mts` (needs a key) |
| Draft letters | 5 of 5 and 3 of 3 per kind passed placeholder validation | `scripts/draft-try.mts` (needs a key) |
| WhatsApp chat sample (215 lines, 185 from the agent) | 137 incidents (130 messages, 55 missed calls grouped by day), about 13 model calls, 9.7–14.0 s in the browser, 16 Dec 2026 | "Or try a sample WhatsApp chat" in the start form; `tests/whatsapp.test.ts` |
| Ask Aabo in 5 languages | 7 of 7 real questions in Pidgin, Yoruba, Igbo and Hausa answered with rule citations and an English copy; "Na criminal dem be?" refused to label the lender; "make I no pay" got the owe line | `scripts/ask-lang-try.mts` (needs a key) |
| Evidence pack seal | Fingerprint read back from a real PDF (unit test); in the browser, the original chat zip matched and the same zip with one extra byte was flagged, 16 Dec 2026 | `tests/fingerprint.test.ts` |

Failures the e2e test found and the fixes are listed in PROGRESS.md (Prompt 4): dropped digits in phone numbers, mixed number formats, forward wrappers breaking dedupe, threats classed as shaming, and a missing incident in one reply.

## Run it

Prerequisites: Node 24 (tested on v24.12.0) and pnpm 10 (tested on 10.26.2).

**Without keys** (tests and offline scripts):

```bash
pnpm install          # install dependencies
pnpm test             # 167 unit tests; e2e tests are skipped
pnpm typecheck        # TypeScript strict
```

**With a Fireworks key** (the app and the e2e tests):

```bash
cp .env.example .env  # then set FIREWORKS_API_KEY=... (server-side only)
pnpm dev              # open http://localhost:3000
pnpm test:e2e         # full pipeline on the sample case, real calls
```

| Do this | See this |
|---|---|
| Press "Try with a sample case" | `/run`: 33 thumbnails turn green, a timer, live counters, the routing panel filling |
| Open Overview | 32 incidents, 9 contacts, 6 days, 2,761% a year, "Not found" on the register |
| Open Timeline, click a rule chip | The rule's exact quote, section, official link and verified-on date |
| Open Documents, "Write all four drafts" | Four letters; the FCCPC letter stays locked until the earliest escalation date |
| Ask "Can they call my boss?" | An answer with rule chips and case facts |
| Choose "Nigerian Pidgin" on Ask, then "Dem fit call my oga for work?" | A Pidgin answer, rule chips, and the English copy the checks read |
| On Documents, enter a complaint date, then "Add reminders to my calendar" | An .ics file with three dated reminders |
| Download the evidence pack, then drop it with the originals on `/verify` | "Every original file matches this evidence pack" |
| In the start form, "Or try a sample WhatsApp chat" | A case built from a fictional 215-line chat export |

`.env.example` also lists `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` and `USE_CLOSED_MODELS`; those are only forwarded to Nexus if `USE_CLOSED_MODELS=1`. Leave them empty.

## Status: what is real and what is not yet

| Part | State |
|---|---|
| Model calls through Nexus Auto | Real, measured |
| Rule library | 15 rules, quotes checked against the official PDFs and signed 16 Dec 2026; `constitution-37` excluded (no official URL) |
| FCCPC register | Real snapshot of the official page, 16 Dec 2026 |
| Sample case | Fictional lender and borrower; screenshots generated by `fixtures/generate.ts`, each stamped SAMPLE |
| Real victim screenshots | Not tested |
| Hosting | Deployed on Vercel: https://aabo-virid.vercel.app (sample case ran end to end there in 13.5 s, 16 Dec 2026) |
| Users | None yet |

## Limitations

- **Not legal advice.** Aabo says which rules *may* apply. It never says a lender broke the law and never helps anyone avoid repaying.
- **Tested on synthetic screenshots and a synthetic chat only.** Blurred photos, cropped screens, dark mode from other apps and real exports (other phone locales, group chats, voice notes) are untested.
- **Chat import reads the export as WhatsApp writes it.** Day-first or month-first dates are worked out from the chat itself; a chat whose dates never pass the 12th is read day-first. Voice notes and stickers are skipped. Up to 3,000 messages.
- **Translations are written by the model** and have not been checked by native speakers. The English copy under each answer is what the safety checks read; rule names, amounts and the fixed safety lines stay in English.
- **The pack fingerprint proves the files weren't changed after the pack was made.** It does not prove when, where or by whom a screenshot was taken.
- **Contacts are counted only when the screenshot shows who received the message.** Otherwise the user must name the contact, or it counts as unnamed.
- **A phone number misread by one digit** (substitution, not a dropped digit) can't be detected.
- **The register is a snapshot** from 16 Dec 2026. A lender's status can change.
- **DEON enforcement status** comes from press reports of the July 2026 judgment; we have not found an official FCCPC statement. The app shows "Rules checked on 16 Dec 2026".
- **Costs are estimates.** Nexus Auto has no published per-token price; we price by the model id returned, using the Fireworks Standard tier table.
- **Not verified:** the NDPC complaint address (the user enters it, with a hint) and a mental-health support line (omitted).
- **Privacy:** nothing is stored on our server, but screenshots are sent to Fireworks for processing. A reload loses the case by design.
- **Upstream stalls:** we saw single calls take 60–250 s during build week. Calls time out after 30 s and retry with backoff.

## Costs and next

- **Cost per case:** about $0.02 for the 33-screenshot sample after the speed fix (routing panel, 16 Dec 2026; approximate prices). The person hosting the app pays.
- **Who pays us:** nothing built. Aabo is free for borrowers.
- **Traction:** none yet. No outside users or feedback so far.
- **Next:**
  1. Test with real screenshots from a consenting borrower.
  2. Add a rate limit so the public demo can't run up the key.
  3. Confirm the NDPC complaint channel and a verified support line.
  4. Find the official FCCPC statement on DEON enforcement.
  5. Add the official Constitution URL for `constitution-37`, or drop it.

## Layout

| Folder | What it is |
|---|---|
| `app/(site)/` | Landing page and start form (`/`) |
| `app/(app)/` | App screens: `/run`, `/case`, `/timeline`, `/documents`, `/ask`, `/routing` |
| `app/api/` | Server routes: `read`, `classify`, `match`, `terms`, `draft`, `ask`, `register` |
| `lib/` | Nexus client, pipeline, timeline, cost, deadlines, register, rules, drafts, validation |
| `lib/prompts/` | One prompt file per model purpose |
| `rules/rules.json` | The verified rule library |
| `data/register.csv` | FCCPC register snapshot |
| `fixtures/` | Sample-case generator, 33 screenshots, ground truth |
| `tests/` | vitest suites (17 files) |
| `scripts/` | Benchmarks, spike, register parser, link checker, screenshot review |
| `design/` | Design tokens, contrast report, brand book |

## Disclosure

- **Built during the buildathon.** First commit: `96b72e3`, 16 Dec 2026 ("Init repo, spike deps, Nexus call wrapper"). No earlier code.
- **AI use:** the code was written with Claude Code running through Fireworks Nexus (`nexus claude`), directed and reviewed by the builder. The app itself calls Fireworks Nexus (`model: "auto"`) with a Fireworks API key for every model step. Rule quotes were machine-checked against the official text, then checked and signed by the builder.
- **Builder:** Onyewuchi Emeka Emmanuel (solo).
- **Main libraries:** Next.js 16, React 19, TypeScript, Tailwind 4, `openai` SDK (pointed at Fireworks), zod, `@react-pdf/renderer`, vitest, Playwright (scripts only).
- **Fairness:** "Kobo Bridge (sample)" and "Chidi (sample)" are fictional. We checked that "Kobo Bridge" has no match on the real register (`scripts/namecheck.mts`).

## License

MIT. See [LICENSE](LICENSE).
