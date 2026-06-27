import { randomUUID } from "node:crypto";
import type {
  ReviewRecord,
  CitationResult,
  ExtractedCitation,
  Verdict,
} from "../types";
import {
  buildCorpusIndex,
  matchCitation,
  loadCaseText,
  entryByCaseId,
  type CorpusIndex,
} from "../corpus";
import { extractCitations } from "./extract";
import { checkExistence } from "./existence";
import { checkFaithfulness } from "./faithfulness";
import { checkInterpretation } from "./interpretation";
import { checkRelevance } from "./relevance";
import { suggestAuthority } from "./suggest";
import { summariseCase } from "./summary";
import { assessCaseStatus } from "./status";
import { convenePanel } from "./panel";
import { adjudicate } from "./adjudicator";
import { computeConfidence } from "./confidence";
import type { AnalyticalInput } from "./analytical";

const CONCURRENCY = 3;

async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, i: number) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function processCitation(
  cite: ExtractedCitation,
  index: CorpusIndex
): Promise<CitationResult> {
  // Layer 1: existence (corpus match + external).
  const corpusMatch = matchCitation(index, cite.caseName, cite.citation);
  const { result: existence } = await checkExistence(cite, corpusMatch);

  // Load source text only when the corpus confirms a match.
  let caseText: string | null = null;
  let caseTextNote = "case not found in the connected repository";
  if (
    corpusMatch &&
    (existence.verdict === "verified_corpus" || existence.matchedSource === "corpus")
  ) {
    const entry = entryByCaseId(index, corpusMatch.caseId);
    if (entry) {
      const text = await loadCaseText(entry.filePath);
      if (text && text.trim().length >= 400) {
        caseText = text;
      } else {
        caseTextNote =
          "matched file is image-scanned / has no extractable text — deep layers abstain";
      }
    }
  } else if (existence.verdict === "verified_external") {
    caseTextNote = "verified only via National Archives; full text not in local repository";
  } else if (existence.verdict === "fabricated") {
    caseTextNote = "case appears fabricated — nothing to analyse";
  }

  const input: AnalyticalInput = { cite, caseText, caseTextNote };

  // Layers 2-4 in parallel (share the cached case text).
  const [faithfulness, interpretation, relevance] = await Promise.all([
    checkFaithfulness(input),
    checkInterpretation(input),
    checkRelevance(input),
  ]);

  // Panel + suggestions + case summary + grounded status in parallel.
  const corpusCaseNames = index.entries.map((e) => e.caseName).slice(0, 80);
  const [panel, suggestion, caseSummary, caseStatus] = await Promise.all([
    convenePanel({ cite, existence, faithfulness, interpretation, relevance }),
    suggestAuthority({
      cite,
      faithfulness,
      interpretation,
      relevance,
      existenceVerdict: existence.verdict,
      corpusCaseNames,
    }),
    summariseCase({ cite, caseText, existenceVerdict: existence.verdict }),
    assessCaseStatus({
      cite,
      caseText,
      existenceVerdict: existence.verdict,
      index,
      selfCaseId: corpusMatch?.caseId ?? null,
    }),
  ]);

  // The grounded status assessment (corpus + National Archives evidence) takes
  // precedence over the summariser's knowledge-based guess when it is confident
  // (i.e. not "unknown"); otherwise the summariser's value remains as fallback.
  if (caseStatus.appealStatus !== "unknown") {
    caseSummary.appealStatus = caseStatus.appealStatus;
  }
  if (caseStatus.precedentialTreatment !== "unknown") {
    caseSummary.precedentialTreatment = caseStatus.precedentialTreatment;
  }
  if (caseStatus.statusNote) {
    caseSummary.statusNote = caseStatus.statusNote;
  }

  // Adjudication + confidence.
  const adjudication = await adjudicate({
    cite,
    existence,
    faithfulness,
    interpretation,
    relevance,
    panel,
  });
  adjudication.confidence = computeConfidence({
    existence,
    layers: [faithfulness, interpretation, relevance],
    panel,
    adjudication,
  });

  return {
    extracted: cite,
    existence,
    corpusMatch,
    faithfulness,
    interpretation,
    relevance,
    suggestion,
    panel,
    adjudication,
    caseSummary,
  };
}

function summarise(citations: CitationResult[]): ReviewRecord["summary"] {
  const s = { total: citations.length, pass: 0, warning: 0, fail: 0, abstain: 0 };
  for (const c of citations) {
    const v: Verdict = c.adjudication.finalVerdict;
    s[v] = (s[v] ?? 0) + 1;
  }
  return s;
}

export async function runReview(opts: {
  briefText: string;
  fileName: string;
  associate: string;
  corpusDir: string;
  inputKind: ReviewRecord["inputKind"];
}): Promise<ReviewRecord> {
  const index = await buildCorpusIndex(opts.corpusDir);
  const { citations } = await extractCitations(opts.briefText);

  const results = await mapLimit(citations, CONCURRENCY, (c) =>
    processCitation(c, index)
  );

  return {
    id: randomUUID(),
    fileName: opts.fileName,
    associate: opts.associate,
    createdAt: new Date().toISOString(),
    briefText: opts.briefText,
    inputKind: opts.inputKind,
    citations: results,
    summary: summarise(results),
  };
}
