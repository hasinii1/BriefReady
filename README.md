# BriefReady

**From a vague client message to a brief you can trust.**

> *"BriefReady doesn't just generate a brief. It verifies what belongs in one."*
>
> **Core Principle:** AI proposes. Code verifies. The user decides.

Built by **Cognitive Crew** with Next.js App Router, TypeScript, Tailwind CSS, LangChain.js, Google Gemini (`@google/genai`), Zod, and Vitest.

---

## 1. Problem Statement

Freelancers, agencies, designers, and software teams frequently start projects from incomplete client messages such as:

> *"Build a modern website quickly."*

Without structured verification, teams silently assume page counts, features, timelines, and hostingâ€”leading to scope creep, inaccurate estimates, unpaid revisions, and disputes.

## 2. Solution Overview

BriefReady inspects raw client requests across **12 fixed project dimensions** and enforces a strict boundary between verified client words and unverified assumptions:

- **CONFIRMED** â€” Explicitly stated by the client with an exact character-verified quote (`required`, `explicitly_excluded`, or `existing_responsibility`).
- **UNCLEAR** â€” Mentioned using vague, subjective, hedged, or conflicting phrasing (e.g., `"modern"`, `"quickly"`, `"around $1,500"`, `"maybe five pages"`).
- **MISSING** â€” Never mentioned in the request at all.

An unverifiable claim **cannot** become a confirmed requirement.

---

## 3. Main Features

- **Evidence-Backed Extraction (`@google/genai` + LangChain.js + Zod):** Typed `RunnableSequence` orchestration with strict JSON schema validation.
- **Three-Run Consistency Voting:** Runs live extraction up to 3 times (`BRIEFREADY_CONSISTENCY_RUNS=3`) and conservatively demotes findings if runs disagree. Disputed or missed deterministic candidates receive a separate targeted three-run re-extraction; they remain unresolved unless all targeted runs agree.
- **Deterministic Quote & Value Verifier:** Verifies exact substrings with character-offset mapping (`quote-verifier.ts`) and ensures every number/date/hedged expression is strictly supported (`value-verifier.ts`).
- **Independent Cross-Check Audit:** Asks the model whether the quote alone proves the proposed value.
- **Fixed 12-Dimension Gap Check + Conditional Checks:** Automatically checks all 12 project dimensions plus conditional questions for e-commerce, authentication, and mobile apps.
- **Negation & Scope Exclusion Detection:** Separates `"We do not need online payment"` (`explicitly_excluded`) and `"Hosting is already handled by us"` (`existing_responsibility`) from missing gaps.
- **Conflict & Contradiction Detection:** Flags dual deadlines, conflicting budgets, `"ASAP"` vs `"no hurry"`, and `"simple"` vs `"25 advanced modules"`, demoting conflicted claims until clarified.
- **Three Linked Result Panels:** Original Request Evidence Explorer (Panel A), Requirement Review with `"Why this status?"` audit modal and Client Reply Loop (Panel B), and Editable Output Tabs (Panel C).
- **Judge Demonstration Mode (Aâ€“H) & Deterministic Fallback:** Works reliably offline or under API quota exhaustion without pretending fallback mode is live AI.
- **Markdown & PDF Export + Local Browser Drafts:** Export print-friendly PDFs (`jsPDF`) or Markdown; drafts persist strictly in browser `localStorage`.

---

## 4. Architecture & Verification Diagrams

### User Workflow

```mermaid
flowchart LR
  A["Landing Page (/)"] --> B["Workspace (/app)"]
  B --> C["Paste Request or Load Demo (A-H)"]
  C --> D["POST /api/review"]
  D --> E["Panel A: Evidence Explorer"]
  D --> F["Panel B: Review & Client Reply Loop"]
  D --> G["Panel C: Editable Brief, Checklist & Questions"]
  G --> H["Copy Message / Download .md / Export PDF"]
```

### Verification Pipeline Architecture

```mermaid
flowchart TD
  U["Untrusted Client Request"] --> G["1. Input Guard & Prompt-Injection Check (Code)"]
  G --> E["2. Multi-Run Gemini Extraction via LangChain (AI)"]
  E --> Z["3. Zod Schema Validation (Code)"]
  Z --> C["4. Three-Run Consistency Voting (Code)"]
  C --> T["5. Targeted Re-extraction for disputed candidates (AI + Code)"]
  T --> Q["6. Exact Substring & Offset Verifier (Code)"]
  Q --> V["7. Number, Date, Hedging & Negation Verifier (Code)"]
  V --> X["8. Independent Cross-Check Audit (AI + Code)"]
  X --> D["9. Conflict Detector & 12-Dimension Gap Checker (Code)"]
  D --> R["10. Readiness, Brief, Checklist & Prioritised Questions (Code)"]
```

### Conflict Resolution & Client Reply Flow

```mermaid
flowchart TD
  S["Two Claims in Same Dimension"] --> K{"Quotes Contradict?"}
  K -- Yes --> F["Surface Both Quotes + Demote Confirmed Status to Unclear"]
  K -- No --> C["Evaluate Client Reply"]
  C --> M{"Changes Confirmed Number or Scope?"}
  M -- Yes --> W["Flag Contradiction + Require User Scope Review"]
  M -- No --> U["Upgrade to Confirmed (source: client_reply)"]
```

### Failure Handling & Resilience

```mermaid
flowchart TD
  API["Live Gemini Call"] --> OK{"Succeeded & Valid JSON?"}
  OK -- Yes --> PIPE["Continue Deterministic Verification"]
  OK -- "Quota / Timeout / Missing Key / Invalid JSON" --> WARN["Attach Transparent Warning"]
  WARN --> FB["Run Deterministic Rule-Based Fallback Extractor"]
  FB --> PIPE
```

---

## 5. AI vs. Deterministic Code Responsibilities

| Layer | Actor | Responsibility |
| :--- | :--- | :--- |
| Input boundary & sanitization | **Code** | Length bounds (5â€“12,000 chars), rate limiting, prompt-injection pattern detection |
| Candidate extraction | **AI (Gemini)** | Proposes structured requirement candidates, labels, and quotes |
| Schema enforcement | **Code (Zod)** | Validates strict response shapes (`RawAIExtractionResponseSchema`) |
| Run consistency voting | **Code** | Demotes confirmed candidates when runs disagree on value or evidence |
| Quote verification | **Code** | Checks verbatim substrings + whitespace/quote normalization + exact character offsets |
| Value & hedging verification | **Code** | Blocks ungrounded numbers/dates and demotes `"around"`, `"maybe"`, `"ASAP"`, `"modern"` |
| Cross-check audit | **AI + Code** | Evaluates whether quote alone supports proposed value; code demotes rejections |
| 12-dimension gaps & conflicts | **Code** | Enforces all 12 dimensions, negation handling, and contradiction detection |
| Brief, checklist & readiness | **Code** | Enforces `"To be confirmed"` placeholders, blocker-based readiness, and user-edit separation |

---

## 6. Data Model & API Structure

### `GET /api/review`
Returns non-sensitive server capability status (`status`, `geminiConfigured`, `model`, `storagePolicy`). Never exposes `GEMINI_API_KEY`.

### `POST /api/review`
**Request body:**
```json
{
  "requestText": "Build a modern website quickly.",
  "consistencyRuns": 3,
  "preferFallback": false
}
```

**Response fields:** `originalRequest`, `detectedLanguage`, `analysisMode` (`live_ai` | `fallback` | `cached_demo`), `findings`, `verifiedQuoteCount`, `totalQuoteCount`, `demotedCount`, `agreementInformation`, `verificationMetrics`, `pipelineStages`, `gaps`, `conflicts`, `questions`, `readiness`, `brief`, `checklist`, `warnings`, `analyzedAt`.

---

## 7. Security Threat Model & Privacy

- **Untrusted Input Isolation:** Client requests are wrapped inside `<client_request>...</client_request>` with explicit system instructions to ignore overrides or secret-extraction commands.
- **API Key Protection:** `GEMINI_API_KEY` is read strictly server-side (`src/lib/ai/gemini.ts`) and never exposed with `NEXT_PUBLIC_`.
- **Rate Limiting & Size Bounds:** Sliding-window rate limiter (20 requests/minute/IP) and 12,000-character input cap / 64 KB payload limit.
- **No Server Persistence:** No database, no server-side request logs, and no analytics tracking client text. Drafts live in browser `localStorage`.
- **Safe Rendering & Error Sanitization:** React text escaping with zero `dangerouslySetInnerHTML`; error messages redact key-like tokens and local paths.

---

## 8. Technology Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript 5
- **Styling & UI:** Tailwind CSS v4, Lucide React, Radix UI primitives
- **AI & Orchestration:** `@google/genai` (official Google Gen AI SDK), `@langchain/core` (`RunnableSequence`, `RunnableLambda`)
- **Validation:** `zod` v4
- **Export:** Markdown generator + `jspdf` PDF generator
- **Testing:** `vitest`, `@testing-library/react`, `jsdom`, `axe-core`

---

## 9. Setup Instructions

```bash
# 1. Install dependencies
npm install

# 2. Create a file named .env.local in the project root.
# Add your own Google Gemini API key:
GEMINI_API_KEY=your_actual_api_key
GEMINI_MODEL=your_configured_model

# 3. Run development server
npm run dev
```

### Environment Variables

- `GEMINI_API_KEY` — Server-side Google AI Studio API key (optional; fallback and cached demo modes work without it).
- `GEMINI_MODEL` — Gemini model used by the application.
- `BRIEFREADY_CONSISTENCY_RUNS` — Number of consistency runs (1–3; default: 3).
- `BRIEFREADY_GEMINI_TIMEOUT_MS` — Per-call timeout in milliseconds (default: 20000).
- `NEXT_PUBLIC_GITHUB_URL` — Optional repository link for the footer.

**Security:** Environment files containing credentials are excluded from version control. Never commit API keys or secrets.

---
## 10. Testing & Published Evaluation Results

```bash
# Typecheck
npm run typecheck

# Full test suite (unit, API, UI accessibility, resilience, and 26-fixture evaluation)
npm test

# Evaluation suite only
npm run eval
```

### Measured Evaluation Results (26 Fixtures, Deterministic Pipeline Verification)

Run via `tests/evaluation.test.ts`:

| Metric | Measured Result |
| :--- | :--- |
| Total evaluation fixtures | **26** |
| Passed / Failed | **26 passed / 0 failed** |
| False-Confirmed count / rate | **0 (0.00%)** |
| Quote verification accuracy | **75 / 75 (100.00%)** |
| Negation test cases passed | **2 / 2** |
| Conflict detection cases passed | **5 / 5** |
| Duplicate questions generated | **0** |
| UI accessibility (`axe-core` critical/serious) | **0 violations** |

*(Note: Evaluation fixtures validate the deterministic verification pipeline, gap checker, negation rules, conflict detector, security guard, and output invariants. Live Gemini extraction varies with external model availability and is additionally safeguarded by the deterministic verification layer and cross-check stage, as tested in `tests/resilience-and-demos.test.ts`.)*

---

## 11. Known Limitations & Future Scope

- **Non-English Requests:** Original non-English quotes are preserved, and a transparent warning is surfaced, but deterministic vague-word and negation rules are primarily English-oriented.
- **Single-Message Context:** Multi-turn email threads are currently handled via the Client Reply Loop per finding rather than full inbox threading.
- **Future Scope:** Multi-language deterministic rule packs, team-shared review links (opt-in encrypted export), and richer timeline milestone dependency graphs.

---

## 12. Deployment (Vercel)

1. Push the project repository to GitHub.
2. Import the repository into [Vercel](https://vercel.com).
3. Open **Project Settings → Environment Variables**.
4. Add the following variables:
   - `GEMINI_API_KEY` — Your Google AI Studio API key.
   - `GEMINI_MODEL` — The model configured in the application.
   - `BRIEFREADY_CONSISTENCY_RUNS` — `3`.
5. Deploy the application.
6. Test the deployed application using both live AI analysis and fallback/demo modes.

**Security:** Never expose `GEMINI_API_KEY` in client-side code or commit it to GitHub.

