# Aabo brand book

*Ààbò* is Yoruba for protection. Aabo turns a loan app's harassment into a dated, cited evidence pack and complaints ready to send.

**Positioning:** a calm record-keeper on the borrower's side. It sounds like a careful clerk, not a lawyer, a hype product or an angry friend.

## Principles

1. **Calm over alarm.** The user is already frightened. We use no red unless the severity is high, no exclamation marks and no countdown pressure.
2. **Code decides, models suggest.** Every number on screen comes from code, and the screen says so ("Calculated by code", "Counted and dated by code").
3. **Cite or stay quiet.** A legal claim always carries a rule chip that opens the exact quote, section, official link and "verified on" date.
4. **Fair to everyone.** We never label a lender. We say "not found on the FCCPC register as of <date>" and "may apply", and let the regulators decide.
5. **Honest about limits.** Every screen says it is not legal advice and that the user may still owe the loan. Sample data is always marked "sample".

## Voice

| Don't | Do |
|---|---|
| "This lender is illegal." | "Not found on the FCCPC register as of 16 Dec 2026." |
| "They broke the law!" | "These rules may apply." |
| "Get your debt cancelled." | "You may still owe the loan. The law limits how lenders can collect it." |
| "AI-powered legal assistant" | "Reads your screenshots and drafts your complaints." |
| "Oops! Something went wrong 😢" | "Couldn't read this screenshot. Try a clearer one, or add it by hand." |

Write in short sentences, plain words and the second person. Use sentence case for everything. Use real dates ("16 Dec 2026"), not "recently".

## Colour

Monochrome first. Dark is the primary theme; light has its own values, not an inversion. All values live in [tokens.json](tokens.json). `scripts/tokens.mts` generates `app/tokens.css` and the computed contrast report in [contrast.md](contrast.md); the script fails if any pair falls below 4.5:1 for text or 3:1 for controls (56 of 56 pass).

| Token | Meaning |
|---|---|
| `bg`, `surface`, `surface-2` | Page, panels, wells |
| `line`, `line-strong` | Hairlines; strong lines for control borders |
| `fg`, `fg-2`, `fg-3` | Text, secondary text, labels |
| `ink` / `ink-fg` | The primary button: the one action that matters |
| `ok` (green) | Protection: read, verified, listed, ready |
| `warn` (amber) | Check this: unsure, possible match, not found, locked |
| `severe` (red) | High severity and failures only |

## Type

- **Geist** for UI and body (14px), **Geist Mono** for labels, eyebrows, code and data. Big numbers use Geist with tabular figures (`t-stat`).
- **Instrument Serif italic** for exactly one accent word per headline ("not your *dignity*").

## Layout and shape

Hairlines over shadows. Radius 12 for panels, 8 for controls, full for chips and status pills. Control heights are 32 and 40. The landing page is set in numbered sections (01 Problem to 08 Start). App screens sit inside the AppShell: sidebar, breadcrumb, page header (eyebrow, title, lead, actions), panels. It works from 390px (most users are on phones) to 1920×1080 (the video).

## The motif: the record line

A sheltering arc over a dated line with ticks, and one lit green square: the day it happened, on the record. It appears in the logo mark, the timeline's day markers and the faint dot grid behind the hero.

## Iconography

Stroke icons on a 24 grid, 1.6 stroke, round caps (`components/ds/Icon.tsx`). An icon never carries meaning alone: every status is a word plus an icon.

## Status vocabulary

- Screenshots: Read · Unsure · Couldn't read · Waiting
- Severity: High · Medium · Low
- Register: Listed · Possible match · Not found · On watchlist · Delisted · CBN licensed
- Rules: May apply · Verified
- Letters: Not written · Writing… · Ready · Template · check it · Locked until <date>

## Data display

Every number is real (measured or computed from the case) or labelled "example" or "sample". Show the working next to the result (the true cost shows every input and step). Mask contacts' numbers by default.

## Motion

Short rises and a pulsing live dot while reading. The hero replays a measured run. `prefers-reduced-motion` turns all of it off.

## Keyboard

⌘K / Ctrl+K opens the command menu (go to a page, run the sample, "Ask Aabo: …"). On the landing page, Enter starts a case. Escape closes drawers.

## Components and pages

- `components/ds/primitives.tsx`: Logo, LogoMark, Button, ButtonLink, Status, Banner, PageHeader, Panel, StatTile, Field, Segmented, Switch, Kbd, CodeBlock
- `components/ds/chrome.tsx`: ThemeToggle, CommandMenu
- `components/ds/Icon.tsx`: icon set
- `components/ui.tsx`: CategoryChip, SeverityBadge, RuleChip, RuleDrawer
- `components/AppShell.tsx`, `components/RoutingPanel.tsx`, `components/site/*`
- Pages: `/` (landing and start), `/run`, `/case`, `/timeline`, `/documents`, `/ask`, `/routing`

Screens are reviewed with `scripts/design-shots.mts <outDir> <dark|light> <width> [--app]`.
