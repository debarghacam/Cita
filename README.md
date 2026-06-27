# Cita

**Every citation, verified before you file.**

Cita is an AI-powered citation-integrity layer for law firms. A partner uploads an
associate's brief, and Cita checks every case citation across an adversarial,
evidence-grounded pipeline — catching hallucinated cases, misapplied authorities,
and precedents that are no longer good law, before the brief is filed.

## The problem

Generative AI has made citation fraud effortless: briefs now arrive with fabricated
cases, real cases cited for propositions they never held, and authorities that have
quietly been overruled. The partner who signs the brief carries the professional
risk — but has no time to re-read every judgment.

## How it works

For each citation extracted from the brief, Cita runs independent checks, each
answering a narrower question, then reconciles them into one partner-facing verdict:

1. **Existence** — Is the case real? Matched against the firm's own connected case
   library first, then the National Archives "Find Case Law" database. The pipeline
   is taught each source's blind spots (e.g. National Archives only covers ~2003
   onward) so an old, famous authority missing from a database is never mistaken for
   a fabrication.
2. **Faithfulness** — Is the case quoted accurately against the full judgment text?
3. **Interpretation** — Is the brief's characterisation of the holding fair?
4. **Relevance & good-law** — Is this the right authority, and is it still valid?
5. **Stronger authority** — Where a citation is weak, suggest a better case.
6. **Case status** — A separate, evidence-grounded engine determines the case's
   **appeal status** (affirmed / reversed / remitted…) and **precedential treatment**
   (followed / distinguished / doubted / overruled / superseded by statute…) by
   scanning *other* cases in the corpus for how they treat this one, plus National
   Archives later-judgment lookups — naming the specific later case.

These feed a **simulated reviewer panel** (three domain-appropriate experts who may
disagree), reconciled by an **adjudicator** under strict precedence rules, with a
**deterministic confidence score** that drops when reviewers disagree.

## Output

- **Colour-coded review UI** — verified / misapplied / fabricated
- **Detailed HTML report**
- **Marked-up Word document** — tracked changes + margin comments injected into the
  *original* `.docx`, preserving the firm's formatting
- **Per-associate / per-domain analytics**

## Tech stack

- Next.js 15 (App Router) · React 19 · TypeScript
- Anthropic Claude (`claude-opus-4-6`) with structured outputs, adaptive thinking,
  and prompt caching
- better-sqlite3 for storage · unpdf / mammoth for document extraction · docx +
  OOXML manipulation for marked-up output

## Getting started

### Prerequisites

- Node.js 18+
- An Anthropic API key
- A local folder of case-law PDFs to act as the corpus

### Setup

```bash
npm install
```

Create `.env.local` (see `.env.local.example`):

```
ANTHROPIC_API_KEY=sk-ant-...
CITA_CORPUS_DIR=/path/to/your/case-law-folder
```

### Run

```bash
npm run dev
```

Open http://localhost:3000, confirm the corpus folder is connected, choose an
associate, and upload or paste a brief.

## Notes

- `.env.local` and the `data/` folder (local database and uploaded files) are
  git-ignored and never committed.
- This is a hackathon project and is provided as-is.
