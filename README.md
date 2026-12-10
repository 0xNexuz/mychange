# MyChange

**Bank, where my change?** Drop in a Nigerian bank statement and MyChange checks every fee on it against the Central Bank of Nigeria's 2026 charge rules, shows which charges appear too high with the rule beside each, and drafts the complaint letter.

**Live:** https://wheremychange.vercel.app

Built for Zura Hack: Beta Edition (7–20 December 2026). All code in this repository was written during the hackathon.

## What it does

1. Reads a statement **in the browser** (PDF, CSV, or pasted alerts). Nothing is uploaded; there is no backend and no network call.
2. Finds the charge lines (transfer fees, stamp duty, VAT, SMS alerts, card and account maintenance, ATM fees and others).
3. Checks each one against the rule in force **on that date** and gives one of six verdicts: above the cap, should be free, ask your bank, within the rule, government tax, not checked.
4. Totals what appears overcharged and writes a complaint letter that cites the rule for each line, with the CBN escalation address.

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

Sources: [CBN Guide to Charges, signed April 2026](https://www.cbn.gov.ng/Out/2026/CCD/Signed%20Guide%20to%20Charges%20April%202026.pdf); CBN press release on the 2020 Guide (December 2019); bank notices on the Nigeria Tax Act 2025. The rule table lives in [`src/core/rules.ts`](src/core/rules.ts).

## How it avoids false accusations

- A fee is within the cap if it is no more than cap × 1.075 (VAT folded in).
- When two transfers sit near one fee, the fee is matched to the one that makes it legitimate.
- A fee that cannot be matched to a transaction is "not checked", unless it is higher than any band allows.
- Stamp duty is checked by day, not by position: it is accepted when any unused payment of ₦10,000 or more exists that day or the day either side, and moves between the customer's own pockets never count.
- Account maintenance is compared with the larger of the current and previous month's debits, at the higher of the two months' rates.
- ATM fees are compared with the off-site maximum, because a statement does not say which ATM was used.
- Charges with no fixed figure in the Guide are questions for the bank, never flags.

## Honest status

| Part | Status |
|---|---|
| Rule engine | **Verified** by unit tests (`npm test`) |
| CSV reading | **Verified** on synthetic exports |
| PDF reading | **Checked by the owner on one real wallet statement** (time, value date, description, debit, credit, balance, channel, reference columns): rows, amounts and descriptions read correctly. Other banks' layouts are untested |
| Pasted alerts | **Experimental.** Patterns not yet checked against a wide set of real alerts |
| Sample statement | **Made-up data**, labelled as such in the app and the PDF |
| 1 May 2026 effective date | From CBN circular coverage (FPR/DIR/PUB/CIR/001/015); the Guide text itself gives no date |
| VAT at 7.5% on bank fees | Assumption; the Guide does not mention VAT |
| Savings vs current account | Not detected; maintenance fees on a savings account are not flagged automatically |

MyChange is not legal or financial advice. A flag means a charge appears to be above the rule, going only by what the statement shows.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # rule engine and parser tests
npm run build      # production build in dist/
npx tsx scripts/sample-pdf.ts   # regenerate public/sample-statement.pdf
```

Stack: Vite, React, TypeScript, pdf.js. No server, no database, no API keys.
