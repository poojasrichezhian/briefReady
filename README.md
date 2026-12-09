# BriefReady: zero-guess project briefs

**Team Code Gods · CodeElitePune**
Poojasri I S (Team Leader) · Aadarshini S S · Surya Prakash M · Amman Kumar D

**Live demo:** `[add your Vercel link]`

Freelancers get project requests like *“Build a modern website quickly.”* BriefReady turns a pasted request into an editable brief where every fact is linked to the client’s exact words. Anything vague or missing becomes a question for the client, never a guess.

![screenshot](docs/screenshot.png)

## What it does

1. **Paste** a client request (or click a “Try an example” button).
2. Every point is labelled **Confirmed**, **Unclear** or **Missing**. Confirmed and Unclear items quote the exact phrase; click a quote to highlight it in the original text, or click the text to jump to the item.
3. **Vague words** (“modern”, “ASAP”, “budget is tight”, “jaldi”) are highlighted.
4. **Contradictions** are flagged (“simple” + login + payments + admin panel; “ASAP” for a large scope; two different deadlines; a feature both wanted and ruled out).
5. **Missing decisions** come from a checklist per project type (website, e-commerce, mobile app, logo/branding, video, general).
6. An **editable brief** is built only from confirmed details. Everything else says *To be confirmed*. Edits are tagged “Edited by you”.
7. **Ranked client questions** (Blocking / Important / Nice to know), as a WhatsApp message or email, friendly or formal, with one-click copy.
8. **Client-reply loop**: paste the client’s answers; open fields are filled from the reply’s exact words and a v1 → v2 change list is shown. Fields you edited are never overwritten: the new answer is offered with “Use this / Keep mine”.
9. **Clarity Score** (0–100) with a breakdown by scope, timeline, budget, content, look and sign-off.
10. Export: copy as Markdown, download `.md`, or print / save as PDF.

## How it works

```
Browser (Next.js UI) ──► /api/analyze, /api/reply (server) ──► Gemini API (optional)
        │                        │
        │                        ├─ Zod schema check on AI output
        │                        ├─ Quote verifier  (lib/verifier.ts, lib/text.ts)
        │                        └─ Rules engine     (lib/rules.ts, lib/lexicon.ts, lib/checklists.ts)
        └─ same rules engine runs in the browser if the server can't be reached
```

**The key idea: the AI can only suggest, code confirms.**

- The AI (Gemini, structured JSON output) suggests items with a label and an exact quote.
- `verifyAiItems` checks every quote against the original text with tolerant matching (case, spacing, punctuation, curly quotes, `...` gaps, whole words only). If the quote is not found, a “Confirmed” item is **downgraded to Unclear** and marked *Couldn’t verify source*.
- The rules engine finds explicit facts (dates, amounts, page counts, named features, who provides content, platforms, revisions, formats) and vague words. It also understands “no login needed” (excluded) and “login can come later” (later phase).
- Missing decisions are decided by deterministic checklists, not by the AI.
- If there is no API key, the AI times out (20 s) or returns malformed JSON, the app falls back to **rules-only mode** and says so on screen. If the server is unreachable, the browser runs the same engine.

| File | What it does |
|---|---|
| `lib/text.ts` | Normalisation with an index map back to the original text, quote finding, negation and “later” detection |
| `lib/verifier.ts` | Checks AI items against the text; downgrades unverifiable ones |
| `lib/llm.ts` | Server-only Gemini call, JSON schema, Zod validation, timeout |
| `lib/rules.ts` | Deterministic detectors and vague-word finder |
| `lib/lexicon.ts` | Vague words, why each is a problem, and the question it becomes |
| `lib/checklists.ts` | Project-type detection and required decisions per type |
| `lib/conflicts.ts` | Contradiction rules |
| `lib/questions.ts` | Ranked client questions |
| `lib/score.ts` | Clarity Score |
| `lib/brief.ts` | Brief built only from confirmed, verified items; keeps user edits |
| `lib/engine.ts` | `analyze()` and `applyReply()` |
| `lib/schema.ts` | Strict validation of an Analysis coming from the browser or storage |
| `scripts/parity.ts` | Checks the built server gives the same answers as the source |
| `components/` | UI: highlighted text, review, brief editor, questions, reply diff |

## Run it locally

```bash
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY (free key: https://aistudio.google.com/apikey)
npm run dev                  # http://localhost:3000
npm test                     # 67 tests
npm run eval                 # accuracy on both labelled sets (add -- --ai to include the AI)
```

Without a key the app works fully in rules-only mode.

## Deploy (Vercel)

1. Push this folder to a **public** GitHub repository.
2. On vercel.com: **Add New → Project →** import the repo (framework: Next.js, no settings to change).
3. In **Settings → Environment Variables**, add `GEMINI_API_KEY` (optional) and redeploy.
4. Open the live link in an incognito window and click each example.

## Testing and accuracy

```bash
npm run check     # typecheck + 67 tests + evaluation
npm run build && npm start      # in one terminal
npm run parity -- http://localhost:3000   # in another: production parity (also runs in CI)
```

**Tests (67):** quote matching, the verifier, every contradiction rule, exclusions, the reply loop and edit protection, money parsing, a regression test for each bug the evaluation found, all API routes (bad input, AI failure modes with a mocked Gemini, rate limit, daily AI cap) and payload validation.

**Production parity.** `npm run parity` sends every evaluation case to the *built* server and requires the same answer as the source code. This exists because the production compiler used to corrupt regexes built from template literals, so “6 page website” was found by every test but never by the deployed app. It is now guarded in CI.

### Evaluation

`npm run eval` scores the engine (rules only; add `-- --ai` for AI + rules, `-- --verbose` to see every miss) on two labelled sets.

| Measure | `eval.json` (12, rules were tuned on it) | `heldout.json`, first run (22) | `heldout.json`, after fixes (22) |
|---|---|---|---|
| Unverified items shown as Confirmed | 0 of 62 | 0 of 101 | 0 of 108 |
| Stated fields found (recall) | 45/45 | 86/97 (89%) | 93/97 (96%) |
| Confirmed items that are right (precision) | 45/48 | 86/87 (99%) | 93/93 (100%) |
| Trap phrases wrongly confirmed | n/a | 0/6 | 0/6 |
| Vague terms flagged | 16/16 | 10/16 (63%) | 17/17 |
| Missing decisions caught | 54/57 | 86/92 (93%) | 86/89 (97%) |
| Contradictions caught / false alarms | 2/3 / 1 | 1/4 / 2 | 3/4 / 0 |
| Project type right | n/a | 21/22 | 21/22 |

**How to read this honestly.**
- `heldout.json` was labelled from the message text alone, before looking at what the engine returned. The **first-run column** is the fair number. The fixes in the last column were made *from* those failures, so that column is no longer held out and will flatter the engine.
- Three gold labels in `heldout.json` were corrected after review (h08, h13, h14): by the product’s own rule a vague word (“simple”, “fast”, “nothing fancy”) makes a field *Unclear*, not *Missing*. All other labels are unchanged.
- In `eval.json` the 3 “wrong” items are gaps in the original labels (e.g. e11 does ask for a registration form), and the 1 false alarm (e03: tight budget with payments and notifications) is debatable.
- Still failing, on purpose: a bare “5000 is fine” with no currency or unit (h11), and a message written in Devanagari script (h22). The second now shows a warning in rules-only mode; the AI path is the answer.
- All 34 messages were written by the team or its assistant. **Add 20–30 real, anonymised client messages to `data/heldout.json`** (same format) and report that first-run result; that is the number that will convince a reviewer.

## Privacy, security and responsible design

- No accounts and no database. The current session is kept only in the browser’s localStorage.
- With an AI key set, the pasted text is sent to Google’s Gemini API for extraction. Users are told this on the page.
- The API key stays on the server. Inputs are size-limited (8,000 characters) and rate-limited per IP (the real client address, not a spoofable header). A daily cap on AI calls (`AI_DAILY_LIMIT`) keeps a free key from being drained. The previous analysis sent to `/api/reply`, and anything restored from localStorage, is validated against a strict schema with size limits. Security headers and a Content-Security-Policy are set in production. Pasted text is treated as data, and the AI prompt tells the model to ignore instructions inside it.
- Labels are shown as words as well as colours; highlights are keyboard-accessible.
- Nothing is sent to the client automatically. The user reviews and edits everything.

## Known limitations

- Rules are tuned for English, with some Hinglish and Tamil-English words; other phrasings may be missed without the AI.
- Contradiction detection covers common patterns only (e.g. a second budget written as a bare number with no unit is missed).
- Messages in non-Latin scripts (Devanagari, Tamil script) need the AI key; rules-only mode warns when it sees one.
- Very long conversations are cut at 8,000 characters.
- The rate limiter is per server instance (best effort on serverless).

## Disclosure of tools and AI assistance

- Built with Next.js 14, React 18, TypeScript, Tailwind CSS, Zod, Vitest, tsx.
- AI model at runtime: Google Gemini (`gemini-2.5-flash` by default), optional.
- **AI coding assistance:** Claude (Anthropic) was used to help write parts of this codebase. `[Team: describe which parts, and what each member wrote, changed and tested.]`
- No templates or code from before the build window. `[Team: confirm, or list anything reused.]`

## Team contributions

`[Each member: one or two lines on what you personally built, tested or wrote. Keep it accurate; judges may ask you to explain it.]`
