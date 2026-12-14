# BriefReady: zero-guess project briefs

**Team Code Gods · CodeElitePune**
Poojasri I S (Team Leader) · Aadarshini S S · Surya Prakash M · Amman Kumar D

**Live demo:** https://briefready-ten-sigma.vercel.app  
**Source code:** https://github.com/poojasrichezhian/briefReady  
**Project PDF:** https://drive.google.com/file/d/1v3eF2-lRIZewUkVKB9P34Fmy-Y9yA3So/view?usp=drivesdk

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
11. **Scope-creep guard** (Round 3): lock the agreed scope, then paste a later client message. Each request is labelled **In scope**, **New work**, **Conflicts with agreed scope** or **Needs detail**, quotes the client’s own words, and a polite change-request note is written for you to copy.
12. **Voice notes and chat screenshots** (Round 3): upload a voice note or a chat screenshot; the AI writes it out as text (audio lines start with the time, e.g. `[0:42]`), you read and correct it, and the normal analysis runs on that text. The request card shows where the text came from.

## How it works

```
Browser (Next.js UI) ──► /api/analyze, /api/reply (server) ──► Gemini API (optional)
        │                        │
        │                        ├─ Zod schema check on AI output
        │                        ├─ Quote verifier  (lib/verifier.ts, lib/text.ts)
        │                        └─ Rules engine     (lib/rules.ts, lib/lexicon.ts, lib/checklists.ts)
        ├─ same rules engine runs in the browser if the server can't be reached
        └─ scope guard (lib/scopeguard.ts) reuses the same engine to compare a new message with the locked scope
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
| `lib/scopeguard.ts` | Compares a new client message with the locked scope; writes the change-request note |
| `scripts/parity.ts` | Checks the built server gives the same answers as the source |
| `components/` | UI: highlighted text, review, brief editor, questions, reply diff |
| `components/ScopeGuardPanel.tsx` | Scope guard tab: lock the scope, check a message, copy the note |

## Run it locally

```bash
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY (free key: https://aistudio.google.com/apikey)
npm run dev                  # http://localhost:3000
npm test                     # 73 tests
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
npm run check     # typecheck + 73 tests + evaluation
npm run build && npm start      # in one terminal
npm run parity -- http://localhost:3000   # in another: production parity (also runs in CI)
```

**Tests (73):** quote matching, the verifier, every contradiction rule, exclusions, the reply loop and edit protection, money parsing, a regression test for each bug the evaluation found, all API routes (bad input, AI failure modes with a mocked Gemini, rate limit, daily AI cap), payload validation, and the scope-creep guard (new work, ruled-out features, changed deadline, quotes taken from the client’s message, the change-request note, and an in-scope message).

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
- The scope-creep guard is covered by unit tests, but it has not yet been scored on a labelled set of real client follow-up messages.

## Privacy, security and responsible design

- No accounts and no database. The current session, including a locked scope, is kept only in the browser’s localStorage.
- With an AI key set, the pasted text is sent to Google’s Gemini API for extraction. Users are told this on the page.
- The API key stays on the server. Inputs are size-limited (8,000 characters) and rate-limited per IP (the real client address, not a spoofable header). A daily cap on AI calls (`AI_DAILY_LIMIT`) keeps a free key from being drained. The previous analysis sent to `/api/reply`, and anything restored from localStorage, is validated against a strict schema with size limits. Security headers and a Content-Security-Policy are set in production. Pasted text is treated as data, and the AI prompt tells the model to ignore instructions inside it.
- Labels are shown as words as well as colours; highlights are keyboard-accessible.
- Nothing is sent to the client automatically. The user reviews and edits everything, including the change-request note.
- Voice notes and screenshots are sent to Google's Gemini API to be read and are not stored by BriefReady. On Google's free API tier, submitted content may be used to improve Google's products (check Google's current terms), so do not upload sensitive recordings.

## Known limitations

- Rules are tuned for English, with some Hinglish and Tamil-English words; other phrasings may be missed without the AI.
- Contradiction detection covers common patterns only (e.g. a second budget written as a bare number with no unit is missed).
- Messages in non-Latin scripts (Devanagari, Tamil script) need the AI key; rules-only mode warns when it sees one.
- Very long conversations are cut at 8,000 characters.
- The rate limiter is per server instance (best effort on serverless).
- The scope guard compares a new message with items the rules engine found (features, page counts, deadline, budget, revisions, platform, deliverable, look and feel), so unusual requests can be missed. Brief fields typed in by hand are not used for the comparison.
- “Lock scope” is saved only in this browser and stands in for the client’s sign-off until the client link is built.
- Voice notes, chat screenshots and a client sharing link are not built yet (see the Round 3 plan).
- Voice and screenshot reading needs the AI key and is limited to 3.5 MB per file (the server's request limit). Transcription of Tamil, Hindi or mixed speech can contain mistakes, which is why the user reviews the text before analysing. Timestamps come from the AI and are approximate. The upload is on the start screen only, not on the client reply tab.

## Round 3 plan

1. **Client clarification link with scope sign-off:** a private, expiring link where the client answers the questions with no account; answers fill the brief with quoted evidence, and the client approves a locked, dated version. *(Planned.)*
2. **Scope-creep guard:** paste any later client message; each request is labelled In scope, New work or Conflicts with agreed scope, and a change-request note is drafted. *(Built: basic version, see above.)*
3. **Voice notes and chat screenshots:** speech-to-text and text recognition turn them into text that remembers its source, with every citation still verified. *(Planned.)*

## Disclosure of tools and AI assistance

- Built with Next.js 16, React 19, TypeScript, Tailwind CSS, Zod, Vitest, tsx.
- AI model at runtime: Google Gemini (`gemini-2.5-flash` by default), optional.
- **AI coding assistance:** We used Claude (Anthropic), as permitted by the event rules, to help write parts of the code. The idea, design decisions, deployment, testing, user feedback and the improvements listed under Team contributions are our team's own work.
- No templates or code from before the build window were used.

## Team contributions

| Member | Role | Contribution |
|---|---|---|
| Poojasri I S (Team Leader) | AI pipeline, deployment | Set up the GitHub repository, Gemini API integration and Vercel deployment; upgraded and merged the improved version; coordinated the team, the README and the Round 2 submission. |
| Aadarshini S S | Verifier and rules engine | Reviewed and tested the quote verifier, rules engine and contradiction rules, and checked results with the automated tests and the evaluation script. |
| Surya Prakash M | Frontend and design | Reviewed and tested the user interface on desktop and mobile, including the highlighting, brief editor, questions and client-reply screens, and checked keyboard accessibility. |
| Amman Kumar D | Research, testing, documentation | Worked on the evaluation test sets and their honest reporting, user testing of the live link, and the Round 2 presentation. |

_Each member can explain and demo their own part._