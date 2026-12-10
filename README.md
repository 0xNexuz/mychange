<h1 align="center">MyChange</h1>

<p align="center"><strong>Bank, where my change?</strong><br>
Check every fee on a Nigerian bank statement against the Central Bank's 2026 charge rules.</p>

<p align="center">
  <a href="https://wheremychange.vercel.app"><strong>Try it live → wheremychange.vercel.app</strong></a>
</p>

<p align="center">
  <img src="docs/images/home.jpg" alt="MyChange home page: a collage case board with a bank, a naira coin, a danfo bus and an envelope, each numbered as a step of the check" width="100%">
</p>

Drop in a statement. MyChange finds the charge lines, checks each one against the rule that was in force on that date, shows which ones appear too high with the rule beside each, and drafts the complaint letter. The statement is read in your browser and is never uploaded.

Built solo for **Zura Hack: Beta Edition** (7–20 December 2026). All code in this repository was written during the hackathon.

## Contents

- [Why it exists](#why-it-exists)
- [What it does](#what-it-does)
- [Screens](#screens)
- [The rules it checks](#the-rules-it-checks)
- [How it avoids false accusations](#how-it-avoids-false-accusations)
- [Privacy](#privacy)
- [Status and limits](#status-and-limits)
- [Run it](#run-it)
- [Project layout](#project-layout)
- [Credits](#credits)
- [Licence](#licence)

## Why it exists

The Central Bank of Nigeria publishes a Guide to Charges that caps what banks may take for transfers, cards, ATMs and account maintenance. The 2026 edition lowered several of them: an inter-bank transfer of ₦5,000 or less now carries no fee, and naira card maintenance fees were removed.

Almost nobody checks. The charges are ₦10 here and ₦53.75 there, spread over thousands of lines, and the rule book is a PDF most customers have never opened. MyChange does the reading for you and puts the rule next to the charge.

## What it does

1. **Reads the statement in the browser.** PDF, CSV, or pasted alert text. There is no backend.
2. **Finds the charge lines:** transfer fees, stamp duty, VAT, SMS alerts, card and account maintenance, ATM fees and others.
3. **Checks each one against the rule for that date** and gives one of six verdicts:

   | Verdict | Meaning |
   |---|---|
   | Above the cap | The fee is higher than the rule allows. Only the excess is counted. |
   | Should be free | The rule sets no fee for this charge. |
   | Ask your bank | The Guide gives no fixed figure, or the statement does not show enough to decide. |
   | Within the rule | Nothing to do. |
   | Government tax | Stamp duty and VAT, shown separately from bank fees. |
   | Not checked | The charge could not be matched to a transaction. |

4. **Totals what appears overcharged** and writes a complaint letter that cites the rule for each line, with the CBN consumer protection address for escalation.

## Screens

**The result.** A ticket with the total, and every flagged charge with the rule it was checked against.

<p align="center">
  <img src="docs/images/result.jpg" alt="Result page on the sample statement: a ticket showing ₦206.00 across 7 charges, beside a list of flagged charges with their reasons" width="100%">
</p>

**How it reads your statement.** The home page explains the check layer by layer, and as a flow of charges through the rules.

<p align="center">
  <img src="docs/images/how.jpg" alt="Exploded view of a statement in layers: statement, charge lines, the rule that day, verdict, letter" width="100%">
</p>

**The complaint letter.** One tap drafts it. Copy it, download it, or open it in your email app.

<p align="center">
  <img src="docs/images/letter.jpg" alt="Complaint letter drafted from the sample result, with fields for name, bank and account digits" width="100%">
</p>

**On a phone.**

<p align="center">
  <img src="docs/images/mobile-home.jpg" alt="Home page on a phone" width="31%">
  &nbsp;
  <img src="docs/images/mobile-result.jpg" alt="Result ticket on a phone" width="31%">
  &nbsp;
  <img src="docs/images/mobile-charges.jpg" alt="Flagged charges list on a phone" width="31%">
</p>

All screenshots show the built-in sample statement, which is made-up data.

## The rules it checks

| Charge | From 1 May 2026 | 1 Jan – 30 Apr 2026 | Source |
|---|---|---|---|
| Inter-bank transfer ≤ ₦5,000 | free | ₦10 | CBN Guide 2026 §7.2.2 / 2020 Guide |
| Inter-bank transfer ₦5,000–₦50,000 | ₦10 | ₦25 | same |
| Inter-bank transfer > ₦50,000 | ₦50 | ₦50 | same |
| Naira card maintenance | free | ₦50 a quarter | §8.2.2 / 2020 Guide |
| Card issuance (regular) | ₦1,500 | ₦1,000 | §8.1.1 / 2020 Guide |
| Other bank's ATM | ₦100 per ₦20,000, plus up to ₦500 off-site | same | §9.1.2 |
| Current account maintenance | ₦0.50 per ₦1,000 of debits | ₦1 per ₦1,000 | §3.1 / 2020 Guide |
| Bills payment | ≤ ₦100 | not checked | §7.4 |
| SMS alerts, tokens, unknown charges | no fixed cap: "ask your bank" | same | §10.14, §7.1, Preface |
| Stamp duty | ₦50, sender pays, transfers ≥ ₦10,000 | same (from 1 Jan 2026) | Nigeria Tax Act 2025 |

**Fees that only show as a VAT line.** Some statements never show the transfer fee itself, only a line such as "VAT on Transfer Fee". MyChange works the fee back from the VAT (VAT ÷ 7.5%) and checks that fee against the transfer it sits beside. If the transfer was ₦5,000 or less after 1 May 2026, the VAT is flagged, because a fee that should be zero carries no VAT. The fee itself is added to the total only when the statement visibly shows it was taken.

Sources: [CBN Guide to Charges, signed April 2026](https://www.cbn.gov.ng/Out/2026/CCD/Signed%20Guide%20to%20Charges%20April%202026.pdf); CBN press release on the 2020 Guide (December 2019); bank notices on the Nigeria Tax Act 2025. The whole rule table lives in one file, [`src/core/rules.ts`](src/core/rules.ts), with the source beside each figure.

## How it avoids false accusations

The bank gets the benefit of the doubt at every step.

- A fee is within the cap if it is no more than cap × 1.075 (VAT folded in).
- When two transfers sit near one fee, the fee is matched to the one that makes it legitimate.
- A fee that cannot be matched to a transaction is "not checked", unless it is higher than any band allows.
- Stamp duty is matched by time first, then by day: it is accepted when any unused payment of ₦10,000 or more exists that day or the day either side. Moves between the customer's own pockets never count. A duty that cannot be proven wrong becomes a question for the bank.
- Account maintenance is compared with the larger of the current and previous month's debits, at the higher of the two months' rates.
- ATM fees are compared with the off-site maximum, because a statement does not say which ATM was used.
- Charges with no fixed figure in the Guide are questions for the bank, never flags.

The app says a charge "appears" to be above the rule. It goes only by what the statement shows, and your bank may have an explanation.

## Privacy

- The statement is parsed in the browser. The app code makes no network request with statement data: there is no backend, no database, no analytics and no API key.
- The result ticket never shows the file name, since statement file names often carry a name and account number.
- **Hide names and numbers** masks people's names and account numbers in the list, for screenshots and screen sharing.
- The "reader report" you can download when a result looks wrong has names hidden.

## Status and limits

| Part | Status |
|---|---|
| Rule engine and parsers | **Tested:** 53 unit tests (`npm test`) |
| PDF reading | **Checked on one real wallet statement** (6,068 rows read, 0 skipped; columns: time, value date, description, debit, credit, balance, channel, reference). Other banks' layouts are untested |
| That real statement's result | 32 charges flagged, ₦134.00, all of them VAT lines on transfer fees for transfers of ₦5,000 or less after 1 May 2026 |
| CSV reading | Tested on synthetic exports only |
| Pasted alerts | **Experimental.** Not yet checked against a wide set of real alerts |
| ATM, card and account maintenance rules | Unit-tested, but not yet met on a real statement |
| Sample statement | **Made-up data**, labelled as such in the app and the PDF |
| Rule figures | Transcribed from the signed CBN Guide; a second, line-by-line check against the PDF is still to be done |
| 1 May 2026 effective date | From CBN circular coverage (FPR/DIR/PUB/CIR/001/015); the Guide text itself gives no date |
| VAT at 7.5% on bank fees | Assumption; the Guide does not mention VAT |
| Mobile money operators | In the Guide's scope list, but §7.2 does not say which transfer bands apply to them, so wording stays "appears" |
| Own-pocket detection | Tuned to one provider's wording (savings sweeps and the like); on other banks, unproven cases fall back to "ask your bank" |
| Savings vs current account | Not detected; maintenance fees on a savings account are not flagged automatically |

MyChange is not legal or financial advice.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # rule engine and parser tests
npm run lint       # oxlint
npm run build      # production build in dist/
npx tsx scripts/sample-pdf.ts   # regenerate public/sample-statement.pdf
```

Requires Node 20.19+ or 22.12+.

## Project layout

```
src/
  core/      rules.ts (dated rule table), classify.ts, audit.ts (the check),
             letter.ts, mask.ts, report.ts, money.ts
  parse/     pdf.ts, lines.ts (PDF rows), csv.ts, alerts.ts
  ui/        collage artwork, exploded view, particle flow, red-string line
  App.tsx    home chapters, result ticket, charge list, letter
  sample.ts  the made-up sample statement
docs/        project context log and README images
scripts/     sample PDF generator
```

To add or correct a rule, edit `src/core/rules.ts` and add a test in `src/core/audit.test.ts`. Every figure must carry its source.

## Credits

- **Libraries:** [React](https://react.dev), [Vite](https://vite.dev), [TypeScript](https://www.typescriptlang.org), [pdf.js](https://mozilla.github.io/pdf.js/) (statement reading), [pdf-lib](https://pdf-lib.js.org) (sample PDF), [Vitest](https://vitest.dev), [oxlint](https://oxc.rs).
- **Fonts:** Anton, Fraunces, Bricolage Grotesque and IBM Plex Mono, via [Fontsource](https://fontsource.org).
- **Artwork:** original SVG drawings made for this project.
- **AI tools:** built with Claude (Anthropic) as coding assistant, including reading the CBN Guide. The demo video's voice-over is Google text-to-speech through Speko; the video was cut with ffmpeg.
- **Hosting:** Vercel.

Made by Eleazar Ekhosu ([@magnuskrypt](https://x.com/magnuskrypt)).

## Licence

[MIT](LICENSE). Free to use, change and share.
