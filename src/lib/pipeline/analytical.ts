import { structured } from "../anthropic";
import {
  LayerAssessmentSchema,
  type LayerAssessment,
  type ExtractedCitation,
} from "../types";

export interface AnalyticalInput {
  cite: ExtractedCitation;
  caseText: string | null; // full corpus text, or null if unavailable
  caseTextNote: string; // explains why text is missing, when null
}

function abstain(reason: string): LayerAssessment {
  return {
    verdict: "abstain",
    confidence: 0,
    summary: "Insufficient evidence to assess",
    detail: reason,
    evidence: [],
  };
}

/**
 * Shared runner for the evidence-based analytical layers (2-4).
 * Follows the framework's "evidence or abstain" principle: if the source text
 * is unavailable, the layer abstains rather than guessing.
 */
export async function runAnalyticalLayer(opts: {
  schemaName: string;
  system: string;
  task: string;
  input: AnalyticalInput;
}): Promise<LayerAssessment> {
  const { cite, caseText, caseTextNote } = opts.input;
  if (!caseText || caseText.trim().length < 400) {
    return abstain(
      `Source case text unavailable for analysis (${caseTextNote}). This layer abstains rather than guess; rely on the existence verdict and human review.`
    );
  }

  const prompt = `CITED CASE: ${cite.caseName} ${cite.citation}

WHAT THE BRIEF ASSERTS THIS CASE STANDS FOR:
${cite.propositionInBrief}

${
  cite.briefQuote
    ? `DIRECT QUOTATION the brief attributes to this case:\n"${cite.briefQuote}"\n`
    : "The brief gives no direct quotation for this case.\n"
}
BRIEF CONTEXT: ${cite.contextSnippet}

${opts.task}

Base every finding ONLY on the case text provided above (the cached document). Quote the exact passages you rely on in the evidence array. If the text does not let you decide, abstain.`;

  return structured({
    schema: LayerAssessmentSchema,
    schemaName: opts.schemaName,
    system: opts.system,
    prompt,
    cacheText: `--- FULL TEXT OF ${cite.caseName} ---\n${caseText}`,
    maxTokens: 6000,
  });
}
