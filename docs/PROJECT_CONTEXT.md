# Project context: MyChange

**Event:** Zura Hack: Beta Edition (first edition), online, 7–20 Dec 2026. Submissions close Sun 20 Dec 23:59 WAT. Prize pool $1,000. Judged 25% each on Impact, Execution, Design, Pitch.
**Submission needs:** public code repo; demo video (2 min max) posted on X with #zurahack tagging @zura_hack, link pasted in the workspace; write-up crediting libraries and AI tools used.
**Builder:** Eleazar (@magnuskrypt, GitHub 0xNexuz), solo.

## Direction (APPROVED 10 Dec 2026)
Bank-charge auditor: statement in, per-charge verdicts against CBN 2026 rules, complaint letter out. Runs fully in the browser.

## State (10 Dec 2026)
- VERIFIED: rule engine (37 tests passing), CSV parser on synthetic data, synthetic-layout PDF parser, production build, UI checked at 390px and 1280px with a PDF upload through the real browser path.
- UNVERIFIED: real bank PDF layouts; real alert formats; how often real statements show flags.
- NOT DONE: git remote, deployment, demo video, write-up, submission.

## Update (10 Dec 2026, later)
- Interface rebuilt as a collage "case board" from the owner's three references: pinned notes, red string drawn on scroll, halftone cut-outs (all original SVG drawings, no photos), hero collage whose numbered strips navigate to the matching step, exploded statement view with a particle "flow" view, coin burst on the result ticket. Reduced motion respected.
- "Hide names and numbers" display toggle added for screen sharing.
- Pushed to github.com/0xNexuz/mychange (main). Deployed to Vercel (team xreyy's projects, project mychange): https://wheremychange.vercel.app, production from main.

## Update (10 Dec 2026, real statement)
- Owner ran a real OPay-style wallet statement (columns: time, value date, description, debit, credit, balance, channel, reference). It produced 23 stamp-duty flags that were position-matching errors.
- Fix: stamp duty is now checked by day (any unused payment of ₦10,000+ the same day, else the day either side); own-pocket sweeps (OWealth, auto-save) never count; time, value date, dashes and references are stripped from descriptions. Row layout verified from two pasted rows only, not from the PDF itself.

## Update (10 Dec 2026, owner's re-run)
- Owner confirmed on the live site that his real wallet statement now reads correctly (descriptions, recipient accounts). Result: 184 stamp duties, 164 matched as tax, 20 flagged (no ₦10,000+ payment within a day). The 20 have not been spot-checked against the PDF by hand; unread-row count not reported.

## Update (10 Dec 2026, reader report from the real statement)
- Owner sent the names-hidden reader report for his 5,935-row wallet statement. It showed the reader skipped 133 rows and overwrote credit amounts with balances: balance figures were being assigned to the credit column. All 20 stamp-duty flags traced to skipped transfers.
- Fixes: rows that print a dash in an empty column are read as three slots (debit, credit, balance); a description line at the foot of a page goes to the row starting the next page; "Transfer to POS ..." counts as a transfer.
- New check from the same report: a "VAT on Transfer Fee" line within 3 seconds of a transfer of ₦5,000 or less after 1 May 2026 is flagged (CBN Guide 2026 s.7.2.2). The fee is counted only when the transfer amount visibly carries it; otherwise only the VAT.
- Not yet re-run by the owner on the fixed build.

## Update (10 Dec 2026, second reader report)
- Fixed build read all 6,068 rows of the owner's statement (0 skipped). Result: 126 stamp duties accepted, 7 unmatched; 70 "VAT on Transfer Fee" lines, 32 of them on transfers of ₦5,000 or less after 1 May 2026 (12 with the ₦9.30 fee visible in the transfer amount). About ₦134 in question.
- Confirmed from the Guide: Mobile Money Operators are in its scope and section 7.2 names no institution type, but it does not say explicitly which 7.2 charges apply to MMOs. Keep the wording "appears".
- Stamp duty tightened again: a duty first claims the qualifying payment made within 120 seconds before it; an unmatched duty is flagged only when it sits right behind a transfer under ₦10,000, otherwise it is a question ("ask"), since it may be a late collection.
- 10 Dec review pass: the result ticket no longer shows the file name (`statementLabel`); lint is clean; README rewritten with screenshots of the sample run (`docs/images/`), the VAT-line fee check, a privacy section, limits and credits. 53 tests pass. Still open: a line-by-line check of the rule figures against the signed CBN PDF, the write-up, and posting the video.
- 10 Dec: MIT licence added (owner's choice). Owner chose to leave the rule figures as transcribed.

## Next actions
1. Run 3–5 real 2026 statements through it (redact names if wanted). Fix the parser per bank; record which banks are verified.
2. If real statements rarely flag, lead the pitch with "charges explained and avoidable".
4. Record the 2-minute demo; write-up must credit pdf.js, React, Vite, fonts and the AI assistance used.

## Decisions
- 10 Dec: no backend and no LLM call; privacy is part of the pitch and the engine must be deterministic.
- 10 Dec: checks cover charges dated 1 Jan 2026 onward only.
- 10 Dec: benefit of the doubt goes to the bank in every ambiguous match.
