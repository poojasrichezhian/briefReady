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
| `components/` | UI: highlighted text, review, brief editor, questions, reply diff |

## Run it locally

```bash
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY (free key: https://aistudio.google.com/apikey)
npm run dev                  # http://localhost:3000
npm test                     # unit tests
npm run eval                 # accuracy on the labelled set (add -- --ai to include the AI)
```

Without a key the app works fully in rules-only mode.

## Deploy (Vercel)

1. Push this folder to a **public** GitHub repository.
2. On vercel.com: **Add New → Project →** import the repo (framework: Next.js, no settings to change).
3. In **Settings → Environment Variables**, add `GEMINI_API_KEY` (optional) and redeploy.
4. Open the live link in an incognito window and click each example.

## Testing and accuracy

`npm test` runs 15 unit tests (quote matching, the verifier, contradictions, exclusions, the reply loop and edit protection).

`npm run eval` scores the engine on `data/eval.json`, rules only:

| Measure | Result |
|---|---|
| Unverified items shown as Confirmed | 0 of 63 |
| Stated fields found | 45 / 45 |
| Vague terms flagged | 16 / 16 |
| Missing decisions caught | 54 / 57 |
| Contradictions caught | 2 / 3 |

**Honest caveat:** these 12 requests were written by the team, the same people who wrote the rules, so the numbers are optimistic. Replace and extend `data/eval.json` with real, anonymised client messages and report those results.

## Privacy, security and responsible design

- No accounts and no database. The current session is kept only in the browser’s localStorage.
- With an AI key set, the pasted text is sent to Google’s Gemini API for extraction. Users are told this on the page.
- The API key stays on the server. Inputs are size-limited (8,000 characters) and rate-limited per IP. Pasted text is treated as data, and the AI prompt tells the model to ignore instructions inside it.
- Labels are shown as words as well as colours; highlights are keyboard-accessible.
- Nothing is sent to the client automatically. The user reviews and edits everything.

## Known limitations

- Rules are tuned for English, with some Hinglish and Tamil-English words; other phrasings may be missed without the AI.
- Contradiction detection covers common patterns only.
- Very long conversations are cut at 8,000 characters.
- The rate limiter is per server instance (best effort on serverless).

## Disclosure of tools and AI assistance

- Built with Next.js 14, React 18, TypeScript, Tailwind CSS, Zod, Vitest, tsx.
- AI model at runtime: Google Gemini (`gemini-2.5-flash` by default), optional.
- **AI coding assistance:** Claude (Anthropic) was used to help write parts of this codebase. `[Team: describe which parts, and what each member wrote, changed and tested.]`
- No templates or code from before the build window. `[Team: confirm, or list anything reused.]`

## Team contributions

`[Each member: one or two lines on what you personally built, tested or wrote. Keep it accurate; judges may ask you to explain it.]`
