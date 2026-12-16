# PROGRESS

## Status (2026-12-16)
- Repo initialised; CLAUDE.md in root; deps: openai, zod, dotenv, tsx, typescript, playwright, unpdf.
- `lib/nexus.ts` written and typechecks (not yet run against the API).
- **Prompt 1 Part A (Nexus spike): NOT DONE. Blocked: no `FIREWORKS_API_KEY` (no `.env`).**
- Prompt 1 Part B (legal sources): partly done, see below.

## Measured numbers
(none yet, needs API key)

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
Verdict: **GO WITH CHANGES** for the legal side; the Nexus spike has not run.

## Next
1. Add FIREWORKS_API_KEY to `.env`, then run Part A spike (scripts/spike.ts not yet written).
2. Human verifies rules and fills verified_by / verified_on.
3. Pick a new fictional lender name.
