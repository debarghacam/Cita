import { z } from "zod";

// ---------- Verdicts & shared enums ----------

export const Verdict = z.enum(["pass", "warning", "fail", "abstain"]);
export type Verdict = z.infer<typeof Verdict>;

export const ExistenceVerdict = z.enum([
  "verified_corpus", // found in the connected local repository (high confidence)
  "verified_external", // found via National Archives (lower confidence)
  "fabricated", // found in NEITHER corpus NOR external API
  "uncertain", // ambiguous match, needs human review
]);
export type ExistenceVerdict = z.infer<typeof ExistenceVerdict>;

export const LEGAL_DOMAINS = [
  "Contract",
  "Tort",
  "Economic Torts",
  "Negligence",
  "Damages / Remedies",
  "Injunctions / Equity",
  "Restitution",
  "Procedure",
  "Other",
] as const;
export const LegalDomain = z.enum(LEGAL_DOMAINS);
export type LegalDomain = z.infer<typeof LegalDomain>;

// ---------- Layer 0: extraction ----------

export const ExtractedCitationSchema = z.object({
  id: z.string().describe("stable slug, e.g. 'lumley-v-gye'"),
  caseName: z.string().describe("Party names, e.g. 'Lumley v Gye'"),
  citation: z
    .string()
    .describe("Reporter/neutral citation as written, e.g. '[1853] 2 E&B 216'"),
  pinpoint: z
    .string()
    .nullable()
    .describe("Paragraph or page pin-cite if present, else null"),
  propositionInBrief: z
    .string()
    .describe(
      "The exact proposition the brief asserts this case stands for (quote or close paraphrase)"
    ),
  briefQuote: z
    .string()
    .nullable()
    .describe("Any direct quotation attributed to the case, else null"),
  contextSnippet: z
    .string()
    .describe("~1-2 sentences of surrounding brief text for context"),
  domain: LegalDomain.describe("Best-guess legal domain of this citation"),
});
export type ExtractedCitation = z.infer<typeof ExtractedCitationSchema>;

export const ExtractionResultSchema = z.object({
  citations: z.array(ExtractedCitationSchema),
});
export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

// ---------- Layer 1: existence ----------

export interface CorpusMatch {
  caseId: string;
  fileName: string;
  caseName: string;
  neutralCitation: string | null;
  score: number; // 0..1 fuzzy
}

export const ExistenceResultSchema = z.object({
  verdict: ExistenceVerdict,
  confidence: z.number().min(0).max(1),
  matchedSource: z.enum(["corpus", "external", "none"]),
  matchedReference: z.string().nullable(),
  headline: z
    .string()
    .describe(
      "ONE complete, self-contained sentence for the results card (no ellipsis, no jargon)"
    ),
  reasoning: z.string().describe("Fuller explanation for the detailed report"),
});
export type ExistenceResult = z.infer<typeof ExistenceResultSchema>;

// ---------- Layers 2-4: analytical layers ----------

export const LayerAssessmentSchema = z.object({
  verdict: Verdict,
  confidence: z.number().min(0).max(1),
  summary: z.string().describe("One-line headline finding"),
  detail: z.string().describe("Full reasoning with reference to the source text"),
  evidence: z
    .array(z.string())
    .describe("Direct supporting quotes from the case text; empty if abstaining"),
});
export type LayerAssessment = z.infer<typeof LayerAssessmentSchema>;

// ---------- Case summary (cited cases) ----------

// This decision's own journey through the courts.
export const AppealStatusEnum = z.enum([
  "not_appealed", // appeal window expired or none sought; decision is final
  "appeal_pending", // appeal filed or permission sought, not yet decided; holding at risk
  "affirmed", // higher court agreed with the result
  "affirmed_other_grounds", // outcome upheld but the cited reasoning was NOT; check ratio
  "reversed", // appellate court overturned THIS decision
  "remitted", // sent back to a lower court for reconsideration; proposition unsettled
  "unknown", // could not be reliably determined
]);
export type AppealStatus = z.infer<typeof AppealStatusEnum>;

// How LATER cases treat this case's principle.
export const PrecedentialTreatmentEnum = z.enum([
  "good_law", // still authoritative, no negative treatment found
  "followed", // a later court applied the principle (positive)
  "approved", // a higher court expressly endorsed the reasoning
  "considered", // discussed neutrally, neither endorsed nor rejected
  "distinguished", // confined to its facts; not killed, but narrowed
  "doubted", // questioned/criticised by later courts
  "per_incuriam", // decided in ignorance of binding authority/statute; reduced weight
  "overruled", // a later court of sufficient authority held it wrong; NOT good law
  "superseded_by_statute", // legislation displaced the common-law position
  "unknown", // could not be reliably determined
]);
export type PrecedentialTreatment = z.infer<typeof PrecedentialTreatmentEnum>;

export const CaseSummarySchema = z.object({
  available: z
    .boolean()
    .describe("false when the case is fabricated or nothing is known"),
  court: z.string().nullable().describe("Deciding court, if known"),
  year: z.string().nullable().describe("Year of decision, if known"),
  facts: z.string().describe("Short factual background, 1-3 sentences"),
  issue: z.string().describe("The legal question(s) before the court"),
  holding: z.string().describe("What the court decided / disposition"),
  ratio: z.string().describe("The ratio decidendi — the binding principle"),
  appealStatus: AppealStatusEnum.describe(
    "This decision's own appellate journey. Use 'unknown' if you cannot reliably tell."
  ),
  precedentialTreatment: PrecedentialTreatmentEnum.describe(
    "How later cases treat this case's principle. Use 'unknown' if you cannot reliably tell."
  ),
  statusNote: z
    .string()
    .describe(
      "ONE short, plain sentence explaining the appeal status / precedential treatment (e.g. naming the overruling case). Empty string if nothing to add."
    ),
  source: z
    .enum(["corpus", "model", "none"])
    .describe("Where the summary came from"),
});
export type CaseSummary = z.infer<typeof CaseSummarySchema>;

// ---------- Layer 5: suggestions ----------

export const SuggestionSchema = z.object({
  caseName: z.string(),
  citation: z.string(),
  inCorpus: z.boolean(),
  rationale: z.string(),
});
export type Suggestion = z.infer<typeof SuggestionSchema>;

export const SuggestionResultSchema = z.object({
  needsStronger: z.boolean(),
  suggestions: z.array(SuggestionSchema),
});
export type SuggestionResult = z.infer<typeof SuggestionResultSchema>;

// ---------- Reviewer panel + adjudicator ----------

export const ReviewerOpinionSchema = z.object({
  reviewer: z.string().describe("Persona, e.g. 'Commercial Damages specialist'"),
  verdict: Verdict,
  confidence: z.number().min(0).max(1),
  opinion: z.string(),
});
export type ReviewerOpinion = z.infer<typeof ReviewerOpinionSchema>;

export const PanelResultSchema = z.object({
  opinions: z.array(ReviewerOpinionSchema),
});
export type PanelResult = z.infer<typeof PanelResultSchema>;

export const AdjudicationSchema = z.object({
  finalVerdict: Verdict,
  confidence: z.number().min(0).max(1),
  headline: z.string().describe("Partner-facing one line summary"),
  rationale: z.string().describe("Why this verdict, reconciling the layers/panel"),
});
export type Adjudication = z.infer<typeof AdjudicationSchema>;

// ---------- Aggregate per-citation result ----------

export interface CitationResult {
  extracted: ExtractedCitation;
  existence: ExistenceResult;
  corpusMatch: CorpusMatch | null;
  faithfulness: LayerAssessment;
  interpretation: LayerAssessment;
  relevance: LayerAssessment;
  suggestion: SuggestionResult;
  panel: PanelResult;
  adjudication: Adjudication;
  caseSummary: CaseSummary;
}

export type InputKind = "pdf" | "docx" | "txt" | "pasted";

export interface ReviewRecord {
  id: string;
  fileName: string;
  associate: string;
  createdAt: string;
  briefText: string;
  inputKind: InputKind;
  citations: CitationResult[];
  summary: {
    total: number;
    pass: number;
    warning: number;
    fail: number;
    abstain: number;
  };
}
