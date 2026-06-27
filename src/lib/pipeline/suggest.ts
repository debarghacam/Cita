import { structured } from "../anthropic";
import {
  SuggestionResultSchema,
  type SuggestionResult,
  type ExtractedCitation,
  type LayerAssessment,
} from "../types";

const SYSTEM = `You are Layer 5 (Stronger Authority) of a legal citation verification pipeline.
Given a citation that the firm's checks have flagged as fabricated, mischaracterised, weak, or merely improvable, suggest stronger or more apt authority for the SAME proposition the brief is trying to support.
- Strongly PREFER authorities that exist in the firm's connected repository (you are given the list). Mark inCorpus accordingly.
- You may suggest well-known leading authorities outside the corpus if clearly better, but flag inCorpus=false.
- Each suggestion needs a concise rationale tying it to the proposition.
- If the original citation is already strong and well-supported, set needsStronger=false and return an empty suggestions array.
Only suggest real, well-established authorities — never invent a case.`;

export function suggestAuthority(opts: {
  cite: ExtractedCitation;
  faithfulness: LayerAssessment;
  interpretation: LayerAssessment;
  relevance: LayerAssessment;
  existenceVerdict: string;
  corpusCaseNames: string[];
}): Promise<SuggestionResult> {
  const {
    cite,
    faithfulness,
    interpretation,
    relevance,
    existenceVerdict,
    corpusCaseNames,
  } = opts;

  return structured({
    schema: SuggestionResultSchema,
    schemaName: "suggestion",
    system: SYSTEM,
    prompt: `PROPOSITION the brief needs to support:
${cite.propositionInBrief}

ORIGINAL CITATION: ${cite.caseName} ${cite.citation}
Domain: ${cite.domain}

FINDINGS SO FAR:
- Existence: ${existenceVerdict}
- Faithfulness: ${faithfulness.verdict} — ${faithfulness.summary}
- Interpretation: ${interpretation.verdict} — ${interpretation.summary}
- Relevance/good-law: ${relevance.verdict} — ${relevance.summary}

AUTHORITIES AVAILABLE IN THE FIRM'S REPOSITORY (prefer these):
${corpusCaseNames.map((n) => `- ${n}`).join("\n")}

Decide whether stronger authority is needed and, if so, suggest the best option(s), preferring the repository list.`,
    maxTokens: 4000,
  });
}
