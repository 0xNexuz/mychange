# AGENTS.md

- Read `docs/PROJECT_CONTEXT.md` before working; update it after material progress.
- Every figure in `src/core/rules.ts` must come from a cited public source with its section number. Never add an inferred cap.
- A new rule or classifier pattern needs a test in `src/core/audit.test.ts` that can fail.
- Verdict wording stays "appears above the rule". Uncertain cases are `ask` or `unchecked`, never `over`.
- No network calls with statement data. The statement stays in the browser.
- Label synthetic data as synthetic. Do not claim a bank's PDF format is supported until a real statement from that bank has been tested.
- Commits are authored by the repository owner. Do not add AI co-author lines.
- Do not push, deploy or submit without the owner's say-so.
