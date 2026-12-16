# Aabo — project spec

**One line:** Aabo turns a loan app's harassment into a dated, cited evidence pack and ready-to-send complaints, in minutes. *Owe money, not your dignity.*

*Ààbò* is Yoruba for protection.

**Buildathon:** Fireworks Ultra-fast Buildathon (HackerSquad), 14–20 Dec 2026, **Indie track**. Submissions due **Mon 21 Dec, 07:59 UTC (08:59 Lagos)**; we submit by **Sun 20 Dec, 22:00 Lagos**. New project, all code written during build week. We build with our coding agent connected through Fireworks Nexus (`nexus claude`), model set to Nexus Auto, using each builder's registered Nexus account email.

**Judging (Indie):** how well the project uses Nexus (required), originality, ambition, whether the build works end to end.

**Video rule:** the demo video must have a real person speaking. AI voiceovers make the submission ineligible.

## The problem

Millions of Nigerians have borrowed from loan apps. When a repayment is late, some lenders message the borrower's contacts (family, colleagues, church members) calling them a thief or fraudster, send threats, and call dozens of times a day. People lose jobs and relationships, and the shame does real harm to mental health. Most victims don't know which laws protect them, what evidence to keep, who to complain to, or that the "₦10,000 loan" they took really cost them over 1,000% a year.

## What Aabo is, and what it is not

- Aabo **organises evidence, explains which rules may apply with exact citations, checks the lender against the official register, calculates the loan's true cost, and drafts complaints.**
- Aabo **is not a lawyer and gives no legal advice.** Every screen says: "General information to help you complain. Not legal advice. For a court case, speak to a lawyer or the Legal Aid Council."
- Aabo **does not help anyone avoid repaying a debt.** It says so plainly: "You may still owe the loan. The law limits *how* lenders can collect it."
- Aabo **never calls a named lender "illegal" or a "criminal".** It says "not found on the FCCPC register as of <date>" and "this may breach <rule>", and lets the regulators decide.

## The legal basis (rule library)

Aabo only cites rules from a **curated rule library** (`rules/rules.json`), never anything the model makes up. Each rule has: `id`, `title` (plain words), `source` (document name), `section`, `quote` (short verbatim text, ≤ 40 words), `url` (official source), `applies_when` (plain description used for matching), `verified_by`, `verified_on`. **A rule only ships if a team member has checked the quote against the official text and filled `verified_by` and `verified_on`.**

Starting list (from research on 16 Dec 2026; every section number and quote must be confirmed against the official PDF in Prompt 1):

| id | Source | What it covers |
|---|---|---|
| `deon-21a` | DEON Consumer Lending Regulations 2025, Reg. 21(a) | Lenders must comply with the Nigeria Data Protection Act 2023 |
| `deon-form001-contacts` | DEON Regulations, Schedule 1 Form 001 (Q15) and DEON Guidelines 2025, Annexure 1 Form 001 (item 16) | Lenders confirm their apps are not designed to access, and won't access, call logs, contacts or photos |
| `deon-18a` | DEON Regulations, Reg. 18(a) | Consumers must be treated without discrimination, exploitation or bias |
| `deon-17a` | DEON Regulations, Reg. 17(a) | Interest, repayment terms and fees must be fully disclosed before the transaction, in simple English |
| `deon-19f` | DEON Regulations, Reg. 19(f) | No fees for products the consumer didn't request |
| `deon-19h` | DEON Regulations, Reg. 19(h) | Credit only on an opt-in basis; automatic or pre-authorised lending is prohibited |
| `deon-25-4` | DEON Regulations, Reg. 25(4) and Reg. 8 | Only approved/licensed lenders may provide consumer lending |
| `deon-22` | DEON Regulations, Reg. 22 | Complain to the lender first; lenders must resolve within 24 hours, or state a time not over 48 hours |
| `deon-guidelines-43-45` | DEON Guidelines 2025, paras 43–45 | First complaint resolved within 48 hours; if unresolved, written notice and resolution within 14 days; then the consumer may escalate to the Commission |
| `deon-26` | DEON Regulations, Reg. 26 | Consumers may seek redress through the FCCPC, including lenderstaskforce@fccpc.gov.ng |
| `deon-27` | DEON Regulations, Reg. 27 | Sanctions: fines up to ₦100m or 1% of turnover for companies, suspension, delisting |
| `ndpa-lawful-basis` | Nigeria Data Protection Act 2023 (section numbers to confirm) | Personal data must be processed lawfully with a lawful basis; third parties in a borrower's contacts are not parties to the loan |
| `ndpa-principles` | NDPA 2023 (section numbers to confirm) | Fairness, purpose limitation, data minimisation |
| `constitution-37` | Constitution of Nigeria 1999, s. 37 | Right to privacy of homes, correspondence, telephone conversations |
| `precedent-soko-2021` | NITDA decision, Aug 2021 (Soko Loan, ₦10m fine) | A precedent, not a rule: a lender was fined after people in a borrower's contacts confirmed receiving shaming messages |

Optional, only if verified in time: the Cybercrimes (Prohibition, Prevention, etc.) Act (as amended in 2024) provisions on threatening messages; the FCCPA 2018 consumer rights sections cited in DEON Form 002.

Note the two complaint timelines: the Regulations (Reg. 22(d): 24h, max 48h) and the Guidelines (paras 43–45: 48h, then 14 days). Show both, citing each.

**Status banner (must stay accurate):** the DEON Regulations took effect on 21 July 2025. Enforcement was paused from 15 April 2026 under an interim injunction from the Federal High Court, Lagos. A later Federal High Court judgment (reported July 2026) found the Regulations within the FCCPC's powers, and the FCCPC updated its register. **Confirm the current status before submitting** and show it in the app as "Rules checked on <date>". The NDPA applies regardless.

## The lender register

- `data/register.csv`: a snapshot of the FCCPC's published register of approved digital lenders (company name, app/brand names, status: full/conditional, source URL, snapshot date). Use the official FCCPC page or PDF only, never a news site's copy. If only a PDF exists, extract it with a script and record the source URL and date.
- Matching: normalise names (lowercase, strip "limited", "ltd", "nigeria", "technologies", punctuation); match on app name and company name; fuzzy similarity ≥ 0.9 for "listed", 0.75–0.9 shown as "possible match: <name>, confirm".
- Output wording only: "Listed on the FCCPC register (full approval) as of <date>", "Possible match", or "Not found on the FCCPC register as of <date>. The FCCPC advises caution with lenders not on its current list." Never "illegal".

## True cost calculator (code only)

Inputs (extracted from the loan offer screenshot and confirmed by the user): amount applied for, **amount actually received** (after upfront fees), total to repay, due date(s), late fees seen.

- Real principal = amount actually received.
- Cost = total repaid − amount received.
- Period rate = cost ÷ amount received.
- Simple annual rate = period rate × 365 ÷ days.
- Also show the compound annual rate, labelled "if this loan were rolled over all year".
- Show the formula and every input on screen. Example: received ₦8,500, repay ₦13,000 in 7 days → cost ₦4,500 = 52.9% for 7 days ≈ 2,760% a year (simple).
- If the offer screen didn't show fees before borrowing (user answers yes/no with screenshots), link `deon-17a`.

## Inputs

1. **Screenshots** (drag in many at once): shaming messages received by contacts (forwarded to the borrower), threatening messages to the borrower, call logs, the loan offer/agreement, the app's permission screen, repayment receipts.
2. **Optional WhatsApp chat export (.zip)** from the lender's recovery agent.
3. **Short form:** app name, lender company (if known), loan dates, amount received, amount to repay, whether they've already complained to the lender (and when), state of residence.

## Pipeline

Each step is a separate request so Nexus Auto routes it independently. The browser orchestrates with a concurrency limit and shows live progress.

| # | Step | Who | Purpose tag |
|---|---|---|---|
| 1 | Read each screenshot: type (message / call log / loan offer / permission screen / receipt / other), sender (number or name), recipient (borrower or a contact), timestamp, text, amounts | Model, many in parallel | `screenshot_read` |
| 2 | Normalise, dedupe (image hash and near-identical text), build the timeline | Code | — |
| 3 | Classify each incident: contact shaming, threat, insult/abusive language, excessive calls, false claims (e.g. "police will arrest you"), unauthorised data use, unclear fee disclosure, automatic loan, other | Model | `incident_classify` |
| 4 | Count and measure: messages per day, calls per day, number of distinct contacts reached, hours of contact (night calls) | Code | — |
| 5 | Match incidents to rules **from the library only**; output rule ids plus a one-sentence reason each | Model (stronger) | `rule_match` |
| 6 | Validate: every rule id exists, is verified, and the reason doesn't add new facts | Code | — |
| 7 | Register check | Code | — |
| 8 | True cost (extract terms: model; calculate: code) | Model + code | `terms_extract` |
| 9 | Draft documents (see Outputs), numbers and citations inserted by code via placeholders | Model (stronger) | `draft_docs` |
| 10 | "Ask Aabo": Q&A over the user's case and the rule library, with tool calls, citations required | Model with tools | `ask` |

### Model outputs (zod)

**screenshot_read**
```ts
{
  kind: "message" | "call_log" | "loan_offer" | "permission_screen" | "receipt" | "other",
  platform: "sms" | "whatsapp" | "phone" | "app" | "unknown",
  sender: string | null,               // number or name as shown
  recipient_is_contact: boolean | null, // true if this was sent to someone in the borrower's contacts
  datetime: string | null,             // as precise as visible
  text: string | null,                 // exact visible text of the message(s)
  calls: Array<{ number: string, datetime: string | null, missed: boolean }>,  // for call logs
  amounts_ngn: number[],
  confidence: number
}
```

**incident_classify** (per incident)
```ts
{ categories: Array<"contact_shaming" | "threat" | "abusive_language" | "excessive_contact" | "false_claim" | "data_misuse" | "fee_disclosure" | "automatic_loan" | "other">,
  severity: "low" | "medium" | "high",
  summary: string }                    // ≤ 25 words, factual, no legal conclusions
```

**rule_match**
```ts
{ matches: Array<{ incident_ids: string[], rule_id: string, reason: string }> }  // rule_id must exist in rules.json
```

## Outputs

1. **Case summary screen:** big numbers (incidents, contacts reached, days of harassment, true annual cost, register status), the status banner and the disclaimer.
2. **Timeline:** every incident in order, with screenshot, date, category chips, and the rules that may apply (each opens the rule card: plain explanation, quote, section, official link, "verified on").
3. **Evidence pack (PDF download):** cover page (case summary), timeline with screenshots, rule cards, true cost working, register result, and an appendix of original screenshots with their file hashes and extraction times. Phone numbers of contacts masked by default (toggle to show for the official copy).
4. **Drafted letters** (editable, copy/download, `mailto:` where an email is known):
   - a. **Complaint to the lender** (first step, per `deon-22` and `deon-guidelines-43-45`), asking them to stop contacting third parties, delete contact data, and give a statement of the account.
   - b. **Escalation to the FCCPC** (lenderstaskforce@fccpc.gov.ng, per `deon-26`), for use after the lender's deadline passes. Aabo shows the earliest date it can be sent, calculated from the first complaint date.
   - c. **Complaint to the NDPC** about the use of contacts' data (confirm the NDPC's official complaint channel in Prompt 1).
   - d. **Message to your contacts:** short and dignified, in English and Pidgin, e.g. "You may have received messages about me from a loan app. They are part of a harassment campaign that I've reported to the FCCPC. Please screenshot and send any message you got to me, and don't reply to them."
5. **Support note:** a calm line that harassment is not your fault, plus one verified Nigerian mental-health support line (verify the number in Prompt 1; if it can't be verified, omit it).
6. **Routing panel** (every screen after a run): per purpose, which models served it (from the response `model` field), calls, p50 latency, tokens/s, estimated cost, plus run totals.

## Non-negotiables

- **Nexus at the core.** Every model call goes through the Fireworks API with `model: "auto"` (OpenAI SDK, base URL `https://api.fireworks.ai/inference/v1`), unless a measured decision in PROGRESS.md pins a specific Fireworks model for one step (e.g. screenshot reading if Auto can't take images). Never hard-code a model ID not confirmed from current docs or a real response.
- **Log every call:** purpose, the response `model` field, latency, tokens in/out, tokens/s, estimated cost. No content in server logs.
- **Code decides, models suggest.** Counts, dates, deadlines, the register result and the true cost are computed by code. Models extract, classify, pick rules from the library and write text. Numbers and citations in drafted text come from code placeholders; reject drafts with digits or section numbers not from placeholders.
- **No invented law.** The model can only reference `rule_id`s from `rules.json`. Unverified rules are excluded at load time. Test this.
- **Validate every model output** with zod; retry once; otherwise mark "couldn't read" and show it.
- **Privacy:** screenshots are processed in the browser session and sent one at a time to our API, which forwards them to Fireworks for processing. No database, no server disk writes. "Delete everything" clears it all. Contacts' numbers masked by default. Be honest in the README that content goes to Fireworks (and Anthropic/OpenAI if closed models are enabled) for processing.
- **Fair to lenders:** the demo uses a **fictional lender** ("QuickCash NG (sample)") with sample screenshots, or real screenshots only with the borrower's written consent and the lender's name blurred in the video. Never publicly accuse a real named company in the video or README.
- **Secrets** in server env only. `.env` never committed; `.env.example` with blanks.
- **Tests** for: cost calculator, deadline calculator, register matching, rule validation (an unknown or unverified rule id is rejected), placeholder enforcement, dedupe.

## Stack

Next.js (App Router) + TypeScript strict, Tailwind, pnpm; `openai` SDK pointed at Fireworks; `zod`; `jszip` (browser, for optional WhatsApp export); a PDF generator for the evidence pack (`@react-pdf/renderer` or Playwright print-to-PDF; decide in the spike); `vitest`. No auth, no DB. Deploy on Vercel unless the spike says otherwise.

## Screens

1. **Start (`/`):** headline "Owe money, not your dignity.", a three-line explanation, drop zone for screenshots, the short form, "Try with a sample case", the privacy note, the disclaimer.
2. **Reading (`/run`):** screenshot thumbnails turning green as they're read, live counters (messages, calls, contacts reached), the Routing panel filling live, a big timer ("47 screenshots read in 9s").
3. **Case (`/case`):** summary numbers, true cost card with the working, register card, status banner.
4. **Timeline (`/timeline`):** incidents with category chips and rule chips; rule card drawer.
5. **Documents (`/documents`):** evidence pack download, the four drafts, earliest-escalation-date logic.
6. **Ask (`/ask`):** "Can they call my boss?", "What happens if I complain?" Answers cite rule ids (rendered as chips) or say "I don't have a rule for that; ask a lawyer or the Legal Aid Council."
7. **Routing (`/routing` + sidebar).**

## Design

Calm, protective, serious, not alarming. Off-white `#F7F5F0` / dark `#121413`. Text `#1B1D1C` / `#EEF0EC`. Accent deep green `#1F6B4F` (protection). Warning amber `#B7791F`. Severe red `#B23A30` (only for high-severity chips). Type: Inter, plus a serif for big numbers (e.g. Fraunces). Tabular numbers. Look great at 1920×1080 (video) and work at 390px (most victims are on phones). The evidence pack PDF must look official and print cleanly in black and white.

## Demo data

- **Sample case (main demo and "Try with a sample case"):** a fictional borrower "Chidi (sample)" and fictional lender "QuickCash NG (sample)". Generator script renders realistic screenshots from HTML (SMS, WhatsApp, call log, loan offer, permission screen), each stamped SAMPLE: 12 shaming messages to 9 different contacts over 6 days, 4 threats including "police will arrest you", 63 calls in 3 days including after 10pm, a loan offer of ₦10,000 with ₦1,500 deducted upfront and ₦13,000 due in 7 days, a permission screen asking for contacts.
- **Real case (optional, makes the video stronger):** a person who agrees in writing to share their screenshots and appear or be described in the video. Blur the lender's name and all contacts' names and numbers in the video.
- Never commit real screenshots or numbers to the repo.

## Repo layout

```
app/                 routes (/, /run, /case, /timeline, /documents, /ask, /routing)
app/api/             read, classify, match, terms, draft, ask
lib/nexus.ts         Fireworks client and call wrapper (logging, retries, zod, concurrency)
lib/timeline.ts      normalise, dedupe, timeline, counts
lib/cost.ts          true cost calculator
lib/deadlines.ts     complaint/escalation dates
lib/register.ts      register load + matching
lib/rules.ts         rule library load + validation
lib/prompts/         one file per purpose
rules/rules.json     curated, verified rule library
data/register.csv    FCCPC register snapshot (with source URL and date)
fixtures/            sample-case generator and outputs
tests/               vitest
PROGRESS.md          status, decisions, measured numbers, rules verification log, gaps, next
```

## Rules for the coding agent

- Small commits. After each build prompt: run tests, update PROGRESS.md, commit, stop and report.
- Don't add features not in this spec without asking. No database, auth or WhatsApp bot.
- Never add a rule, quote or section number to `rules.json` from memory. Only from the official text, with the URL, and leave `verified_by` empty for a human to fill.
- If something in this spec turns out to be wrong, stop, write it in PROGRESS.md, propose the smallest change and wait.
