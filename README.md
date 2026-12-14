# BriefReady: Zero-Guess Project Briefs

### AI-Powered Requirement Clarification and Scope Management Platform

**Team Code Gods · CodeElitePune Hackathon**

**Team Members:**
- Poojasri I S – Team Leader
- Aadarshini S S
- Surya Prakash M
- Amman Kumar D

**Live Demo:** https://briefready-ten-sigma.vercel.app  
**Source Code:** https://github.com/poojasrichezhian/briefReady

---

## 1. Project Overview

Freelancers and development teams often receive incomplete, vague, or confusing project requirements from clients.

Messages such as:

- "Build a modern website."
- "Complete it ASAP."
- "My budget is tight."
- "Make it user-friendly."

can lead to misunderstandings, missing requirements, unrealistic expectations, and unexpected project changes.

**BriefReady** is an AI-powered requirement clarification platform that transforms vague client messages into structured, editable, and evidence-based project briefs.

It identifies confirmed, unclear, and missing requirements, detects contradictions, generates clarification questions, and helps freelancers establish an agreed project scope with clients.

### Our Core Principle

> The AI can suggest, but code confirms.

Every confirmed requirement must be supported by the client's original words. BriefReady prioritizes evidence, transparency, and human verification rather than allowing AI to guess missing information.

---

## 2. Problem Statement

Unclear project requirements create communication gaps between clients and freelancers.

### Major Challenges

- Incomplete project descriptions.
- Ambiguous deadlines and budgets.
- Missing technical and functional requirements.
- Conflicting client expectations.
- Repeated clarification conversations.
- Unexpected additions to the agreed project scope.
- Difficulty documenting client approval.

### Our Solution

BriefReady provides a structured workflow to analyse client requirements, identify missing information, generate clarification questions, create project briefs, and manage changes after the scope is agreed upon.

---

## 3. Key Features

### 3.1 Intelligent Requirement Classification

BriefReady analyses client messages and classifies requirements into three categories.

| Category | Description |
|---|---|
| Confirmed | Clearly stated information supported by the client's exact words. |
| Unclear | Information that is mentioned but needs further clarification. |
| Missing | Important project decisions that have not been provided. |

### 3.2 Evidence-Based Verification

- Extracts exact phrases from client messages.
- Links each requirement to its original source.
- Highlights the corresponding text when a quote is selected.
- Prevents unsupported AI-generated information from being marked as Confirmed.
- Downgrades unverifiable AI suggestions to Unclear.

### 3.3 Vague-Term Detection

Identifies ambiguous expressions such as:

- Modern
- ASAP
- User-friendly
- Budget is tight
- Jaldi

It converts vague expressions into specific clarification questions.

### 3.4 Contradiction Detection

Identifies conflicting requirements, including:

- Simple website requests combined with complex features.
- Conflicting project deadlines.
- Features that are both requested and ruled out.
- Unrealistic expectations involving project scope and timelines.

### 3.5 Project-Type Checklists

Uses project-specific checklists to identify missing decisions for:

- Websites
- E-commerce applications
- Mobile applications
- Logo and branding projects
- Video projects
- General projects

### 3.6 Editable Project Brief

- Builds the project brief using confirmed and verified information.
- Displays unresolved information as "To be confirmed".
- Allows users to edit project details.
- Marks manually updated information as "Edited by you".
- Protects manual edits when client replies are processed.

### 3.7 Ranked Clarification Questions

Generates questions based on priority:

- Blocking
- Important
- Nice to know

Questions can be formatted as friendly or formal WhatsApp messages and emails, with one-click copying.

### 3.8 Client Reply Processing

- Accepts client responses.
- Extracts answers from the client's exact words.
- Updates unresolved brief fields.
- Displays a version comparison showing changes from v1 to v2.
- Protects manually edited fields using "Use this" and "Keep mine" options.

### 3.9 Clarity Score

Generates a score from 0–100 based on:

- Project scope
- Timeline
- Budget
- Content
- Look and feel
- Sign-off

Helps users understand how complete their project requirements are.

### 3.10 Brief Export

Users can:

- Copy the brief as Markdown.
- Download the brief as a `.md` file.
- Print the brief.
- Save the brief as PDF.

---

## 4. Round 3 – Major Enhancements

Round 3 focuses on extending BriefReady beyond requirement analysis by introducing scope protection, multimedia requirement extraction, and direct client clarification.

### 4.1 Scope-Creep Guard

Scope-Creep Guard helps freelancers identify unexpected client requests after the original project scope has been agreed upon.

**Workflow:**

1. Freelancer locks the agreed project scope.
2. A later client message is submitted.
3. BriefReady compares the new request with the locked scope.
4. Each request is classified into one of four categories.

| Classification | Meaning |
|---|---|
| In scope | Already included in the agreed project. |
| New work | A new requirement outside the agreed scope. |
| Conflicts with agreed scope | Contradicts an existing agreed requirement. |
| Needs detail | Requires additional clarification. |

**Additional Capabilities:**
- Uses the client's original words as evidence.
- Identifies new features and changed expectations.
- Detects conflicting requirements.
- Generates polite change-request messages.
- Allows freelancers to copy and communicate the proposed changes.

**Benefit:** Helps freelancers manage scope changes and communicate additional work clearly.

### 4.2 Voice Notes and Chat Screenshot Analysis

Clients do not always communicate through structured text. They may send voice recordings or screenshots of conversations.

BriefReady supports both input types.

**Supported Inputs:**
- Audio recordings.
- Chat screenshots.

**How It Works:**

1. User uploads an audio recording or chat screenshot.
2. Google Gemini processes the uploaded content.
3. Audio is transcribed into text, while screenshots are analysed for their message content.
4. Audio transcription may include approximate timestamps.
5. Extracted text is displayed in the request input area.
6. User reviews and corrects the extracted content.
7. Normal requirement analysis runs on the reviewed text.

**Key Benefits:**
- Converts unstructured communication into analysable text.
- Reduces manual transcription effort.
- Preserves the source of the submitted requirement.
- Allows human review before analysis.

**Technical Note:** Gemini API access is required for multimedia extraction. Uploaded files are sent to Google's AI service and are not stored by BriefReady. The upload limit is 3.5 MB per file.

### 4.3 Client Clarification Link with Scope Sign-Off

BriefReady allows freelancers to share project clarification questions directly with clients through an expiring link.

Clients can respond without creating an account.

**Freelancer Workflow:**

1. Analyse the client's original request.
2. Generate clarification questions.
3. Create a shareable client clarification link.
4. Send the link to the client.
5. Check for submitted answers.
6. Add the answers to the project brief.
7. Review the updated brief.
8. Lock the approved project scope.

**Client Workflow:**

1. Open the shared clarification link.
2. Review the project summary.
3. Answer the clarification questions.
4. Review the information.
5. Check the agreement confirmation.
6. Approve the project scope.

**Key Capabilities:**
- Expiring shareable links.
- No client account required.
- Client-side clarification form.
- Answer submission and retrieval.
- Scope approval confirmation.
- Freelancer-controlled scope locking.
- Ability to stop or revoke a client link.

**Data Storage:** Upstash Redis stores and retrieves client-link information.

**Important Security and Approval Notes:**
- Link access is possession-based. Anyone with the link may be able to access the clarification page and submit answers or approval.
- The client sees the brief snapshot available when the link is created.
- Later freelancer edits are not automatically reflected in an existing client link.
- Approval is an in-app confirmation record, not a legally certified digital signature.
- Users should avoid sharing sensitive information through public or forwarded links.

**Benefit:** Creates a clearer communication and approval process between freelancers and clients.

---

## 5. Application Workflow

```text
              CLIENT REQUIREMENTS
                      |
          +-----------+-----------+
          |           |           |
        Text        Voice      Screenshot
          |           |           |
          |      Gemini AI        |
          |           |           |
          +-----------+-----------+
                      |
             REQUIREMENT ANALYSIS
                      |
          +-----------+-----------+
          |           |           |
       Confirmed    Unclear     Missing
          |           |           |
          +-----------+-----------+
                      |
           EVIDENCE VERIFICATION
                      |
          CONTRADICTION DETECTION
                      |
              CLARITY SCORE
                      |
          CLARIFICATION QUESTIONS
                      |
             EDITABLE BRIEF
                      |
           CLIENT CLARIFICATION
                      |
              CLIENT ANSWERS
                      |
             UPDATED BRIEF
                      |
              SCOPE APPROVAL
                      |
              LOCKED SCOPE
                      |
              SCOPE-CREEP GUARD
                      |
             CHANGE DETECTION
                      |
             CHANGE REQUEST
```

---

## 6. System Architecture

BriefReady uses a combination of AI processing, deterministic rules, quote verification, validation, and persistent client-link storage.

### Architecture Components

**1. Frontend Layer**
- Next.js application.
- React user interface.
- Tailwind CSS styling.
- Requirement input and analysis screens.
- Project brief editor.
- Scope management interface.
- Client clarification interface.

**2. Application and API Layer**
- Next.js API routes.
- Request processing.
- Input validation.
- AI communication.
- Client-link operations.

**3. Intelligence Layer**
- Google Gemini API.
- AI-assisted requirement extraction.
- Quote verification.
- Rule-based requirement detection.
- Vague-term detection.
- Contradiction detection.
- Project-type checklists.
- Scope comparison.

**4. Data and Validation Layer**
- Zod schema validation.
- Upstash Redis for client-link information.
- Client answers and approval information.

**5. Deployment Layer**
- Vercel hosting.
- GitHub source-code management.

### Architecture Diagram

```text
+--------------------------------------+
|              USER INPUT              |
|                                      |
|   Text | Voice Notes | Screenshots   |
+------------------+-------------------+
                   |
                   v
+--------------------------------------+
|          NEXT.JS APPLICATION         |
|                                      |
|       React UI + Next.js APIs        |
+------------------+-------------------+
                   |
                   v
+--------------------------------------+
|           INTELLIGENCE LAYER         |
|                                      |
|       Google Gemini API              |
|       Rule-Based Engine              |
|       Quote Verification             |
|       Contradiction Detection        |
|       Scope-Creep Guard              |
+------------------+-------------------+
                   |
                   v
+--------------------------------------+
|          VALIDATION & STORAGE        |
|                                      |
|       Zod Validation                 |
|       Upstash Redis                  |
+------------------+-------------------+
                   |
                   v
+--------------------------------------+
|              OUTPUT                 |
|                                      |
|       Verified Project Brief         |
|       Clarification Questions        |
|       Client Answers                 |
|       Scope Approval                 |
|       Change Requests                |
+--------------------------------------+
```

---

## 7. Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16 | Full-stack application framework |
| React 19 | User interface development |
| TypeScript | Type-safe development |
| Tailwind CSS | Responsive UI styling |
| Node.js | JavaScript runtime |
| Google Gemini API | AI-powered analysis and multimedia extraction |
| Zod | Data and response validation |
| Upstash Redis | Client-link data storage |
| Vitest | Automated testing |
| Vercel | Application deployment |
| Git and GitHub | Version control and source-code management |

---

## 8. Important Technical Concepts

### AI + Rule-Based Hybrid Approach

BriefReady does not depend entirely on AI.

It combines AI-generated suggestions with deterministic rules to improve reliability.

**AI Responsibilities:**
- Understands natural-language requirements.
- Suggests requirement classifications.
- Extracts information from audio and screenshots.
- Helps process client responses.

**Rule-Based Engine Responsibilities:**
- Detects explicit project facts.
- Identifies vague terms.
- Checks contradictions.
- Identifies missing project decisions.
- Verifies AI-generated quotations.
- Compares new requests with the agreed scope.

### Quote Verification

The AI suggests requirements with their supporting quotations.

The `verifyAiItems` function checks whether each quotation can be found in the original client message using tolerant text matching.

If a quotation cannot be verified, a Confirmed item is downgraded to Unclear.

This prevents unsupported information from being treated as confirmed.

### Fallback Mechanism

If Gemini is unavailable, times out, returns invalid structured output, or no API key is configured, BriefReady can fall back to rules-only analysis.

The application also runs the same rules engine in the browser when the server cannot be reached.

---

## 9. Project Structure

```text
briefready/
│
├── app/
│   ├── api/
│   │   ├── analyze/
│   │   ├── reply/
│   │   └── share/
│   │
│   ├── c/
│   │   └── [token]/
│   │       └── page.tsx
│   │
│   ├── page.tsx
│   └── layout.tsx
│
├── components/
│   ├── App.tsx
│   ├── ClientView.tsx
│   ├── ClientLinkPanel.tsx
│   ├── ScopeGuardPanel.tsx
│   └── ...
│
├── lib/
│   ├── text.ts
│   ├── verifier.ts
│   ├── llm.ts
│   ├── rules.ts
│   ├── lexicon.ts
│   ├── checklists.ts
│   ├── conflicts.ts
│   ├── questions.ts
│   ├── score.ts
│   ├── brief.ts
│   ├── engine.ts
│   ├── schema.ts
│   ├── scopeguard.ts
│   ├── share.ts
│   └── shareApi.ts
│
├── tests/
│   └── ...
│
├── scripts/
│   └── parity.ts
│
├── data/
│   ├── eval.json
│   └── heldout.json
│
├── public/
├── .env.example
├── package.json
├── tsconfig.json
└── README.md
```

---

## 10. Installation and Local Setup

### Prerequisites

- Node.js
- npm
- Git
- Google Gemini API key (for AI features)
- Upstash Redis account (for client clarification links)

### Step 1: Clone the Repository

```bash
git clone https://github.com/poojasrichezhian/briefReady.git
```

### Step 2: Open the Project

```bash
cd briefReady
```

### Step 3: Install Dependencies

```bash
npm install
```

### Step 4: Configure Environment Variables

Create a `.env.local` file in the project root.

Add:

```env
GEMINI_API_KEY=your_gemini_api_key

UPSTASH_REDIS_REST_URL=your_upstash_redis_rest_url

UPSTASH_REDIS_REST_TOKEN=your_upstash_redis_rest_token
```

**Environment Variable Details:**

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Enables Gemini-powered analysis and multimedia extraction |
| `UPSTASH_REDIS_REST_URL` | Connects the application to Upstash Redis |
| `UPSTASH_REDIS_REST_TOKEN` | Authenticates Redis operations |

Never commit `.env.local` or expose API keys and Redis tokens publicly.

Without a Gemini key, the application can use rules-only analysis. Client-link functionality requires valid Upstash configuration.

### Step 5: Start the Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

---

## 11. Deployment – Vercel

BriefReady is deployed using Vercel.

### Deployment Steps

1. Push the project to GitHub.
2. Open the Vercel dashboard.
3. Select Add New → Project.
4. Import the BriefReady GitHub repository.
5. Select Next.js as the framework.
6. Configure the environment variables.
7. Deploy the application.
8. Wait for the deployment status to become Ready.
9. Open the production URL and test the application.

### Required Production Environment Variables

Configure the following in:

**Vercel → Project → Settings → Environment Variables**

```env
GEMINI_API_KEY
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
```

Add the required values without committing them to GitHub.

After changing environment variables, redeploy the application so the changes take effect.

### Live Application

https://briefready-ten-sigma.vercel.app

---

## 12. Testing and Evaluation

BriefReady uses automated tests and labelled evaluation datasets to measure the reliability of its requirement-analysis engine.

### Automated Testing

Latest test results:

- **7 test files passed**
- **96 automated tests passed**
- **TypeScript typecheck passed**

Tests cover:

- Quote matching and verification.
- Requirement classification.
- Contradiction detection.
- Exclusion handling.
- Client reply processing.
- Manual edit protection.
- API input validation.
- AI failure handling.
- Rate limiting.
- Scope-Creep Guard.
- Client clarification functionality.

### Commands

Run the type checker:

```bash
npm run typecheck
```

Run automated tests:

```bash
npm test
```

Run evaluation:

```bash
npm run eval
```

Run the complete check:

```bash
npm run check
```

Build the application:

```bash
npm run build
```

Run production parity testing against a running local production server:

```bash
npm run parity -- http://localhost:3000
```

---

## 13. Evaluation Results

The latest rules-only evaluation results are:

| Evaluation Metric | Result |
|---|---:|
| Unverified items incorrectly marked Confirmed | 0/108 |
| Confirmed requirement recall | 93/97 (96%) |
| Confirmed requirement precision | 93/93 (100%) |
| Trap phrases wrongly confirmed | 0/6 |
| Vague terms detected | 17/17 (100%) |
| Missing decisions detected | 86/89 (97%) |
| Fields wrongly classified as Missing | 3 |
| Contradictions detected | 3/4 |
| Contradiction false alarms | 0 |
| Project-type classification | 21/22 |

### Understanding the Results

**Precision – 100%**

All 93 items classified as confirmed in this evaluation were correct.

**Recall – 96%**

The engine identified 93 out of 97 stated requirements.

**Vague-Term Detection – 100%**

All 17 labelled vague terms were detected.

**Missing-Decision Detection – 97%**

The engine identified 86 out of 89 labelled missing decisions.

**Unverified Confirmation – 0/108**

No unverified items were incorrectly presented as Confirmed in the latest evaluation.

**Important Evaluation Note:**

These results come from the project's labelled evaluation datasets. The held-out dataset was used to identify errors and guide subsequent improvements. Therefore, the after-fixes results should not be presented as an untouched independent benchmark or as guaranteed real-world accuracy.

The evaluation also does not establish the accuracy of multimedia extraction or Scope-Creep Guard on a large independent real-world dataset.

---

## 14. Privacy, Security and Responsible AI

BriefReady follows several practices to protect user information and improve transparency.

### API Security

- Gemini API keys are kept on the server.
- API inputs are validated.
- Request-size limits are applied.
- API requests are rate-limited.
- Daily AI usage limits help prevent excessive API consumption.
- Security headers and Content Security Policy are configured.

### Data Handling

- Client-link information is stored using Upstash Redis.
- Client clarification links are designed to expire.
- Users can stop or revoke links.
- Voice recordings and screenshots are processed through Google's Gemini API.
- BriefReady does not store uploaded audio or screenshots.
- Client-link access is based on possession of the shareable link.

### Responsible AI

- AI-generated requirements are verified against original client messages.
- Unsupported information is not accepted as Confirmed.
- Users can review and correct extracted multimedia text.
- Users control whether to send clarification messages.
- Client approval is represented as an in-app record, not a certified legal signature.

Users should avoid uploading sensitive client recordings or screenshots.

---

## 15. Known Limitations

- Requirement rules are primarily tuned for English, with some Hinglish and Tamil-English expressions.
- Unusual wording may require AI assistance.
- Contradiction detection covers common patterns rather than every possible conflict.
- Non-Latin scripts may require Gemini for better interpretation.
- Very long messages are limited by the application's input-size restrictions.
- Audio transcription may contain errors, especially with mixed languages.
- Audio timestamps are approximate.
- Multimedia extraction requires a Gemini API key.
- Voice and screenshot uploads are limited to 3.5 MB per file.
- Client clarification links use possession-based access rather than authenticated client accounts.
- Existing client links display the brief snapshot created when the link was generated.
- Client approval is an application-level confirmation, not a legally certified signature.
- Scope-Creep Guard may miss unusual requests that are not recognised by the current comparison rules.
- Scope-Creep Guard has not yet been evaluated on a large independently labelled real-client dataset.

---

## 16. Future Enhancements

Potential improvements include:

1. **Multilingual Support** – Improve support for regional and international languages.
2. **Improved AI Accuracy** – Enhance requirement extraction and verification.
3. **Advanced Project Templates** – Introduce more industry-specific checklists.
4. **Team Collaboration** – Allow multiple team members to manage project briefs.
5. **Project Tracking** – Add progress monitoring and milestone management.
6. **Client Authentication** – Introduce stronger client identity verification.
7. **Advanced Scope Management** – Improve change tracking and approval history.
8. **Real-World Evaluation** – Expand testing using anonymised client messages and follow-up requests.

---

## 17. Disclosure of Tools and AI Assistance

- Application framework: Next.js 16.
- UI library: React 19.
- Programming language: TypeScript.
- Styling: Tailwind CSS.
- AI model: Google Gemini (`gemini-2.5-flash` by default).
- Validation: Zod.
- Testing: Vitest.
- Storage: Upstash Redis.
- Deployment: Vercel.

**AI Coding Assistance:**

Claude (Anthropic) was used to assist with parts of the code development, as permitted by the hackathon rules.

The project idea, design decisions, integration, testing, deployment, evaluation and improvements were developed and reviewed by the team.

---

## 18. Team Contributions

| Member | Role | Contribution |
|---|---|---|
| Poojasri I S | Team Leader | GitHub repository setup, Gemini API integration, Vercel deployment, application integration, project coordination and documentation. |
| Aadarshini S S | Verifier and Rules Engine | Quote verification, requirement analysis, rules-engine testing and contradiction detection. |
| Surya Prakash M | Frontend and Design | User interface development and testing, highlighting, brief editor, clarification screens and responsive design. |
| Amman Kumar D | Research, Testing and Documentation | Evaluation datasets, testing, result analysis, user testing and presentation documentation. |

Each team member should be able to explain and demonstrate their respective contributions.

---

## 19. Project Impact

BriefReady aims to improve the way freelancers and clients begin and manage projects.

### Key Benefits

- Reduces communication gaps.
- Identifies missing requirements early.
- Encourages evidence-based decisions.
- Simplifies client clarification.
- Helps freelancers manage scope changes.
- Creates a structured approval workflow.
- Improves project planning and transparency.

### Our Vision

To make every project begin with clear requirements, shared expectations, and documented agreement.

---

## 20. Conclusion

BriefReady transforms unclear client communication into structured and actionable project briefs.

By combining AI-powered analysis, deterministic verification, multimedia extraction, intelligent clarification, and scope management, it helps freelancers make better decisions before and during project execution.

Our Round 3 enhancements extend the platform from requirement clarification to a more complete project communication and scope-management workflow.

> **BriefReady – Clear Requirements. Confident Decisions. Successful Projects.**

---

## Links

**Live Application:**  
https://briefready-ten-sigma.vercel.app

**GitHub Repository:**  
https://github.com/poojasrichezhian/briefReady

**Hackathon:**  
CodeElitePune

**Team:**  
Code Gods