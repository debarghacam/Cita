import { structured } from "../anthropic";
import {
  PanelResultSchema,
  type PanelResult,
  type ExtractedCitation,
  type ExistenceResult,
  type LayerAssessment,
} from "../types";

const SYSTEM = `You are convening a PANEL of senior legal reviewers to scrutinise one citation in an associate's brief.
Simulate 3 distinct expert reviewers appropriate to the citation's legal domain (e.g. a "Commercial Damages specialist", an "Economic Torts silk", a "Litigation risk partner"). Give each a realistic persona title.
Each reviewer reviews the layered findings and gives an independent verdict (pass/warning/fail/abstain), a confidence (0-1), and a short opinion in their own voice. Reviewers may disagree — that is expected and useful. They should focus on whether the partner can safely rely on this citation as filed.`;

export function convenePanel(opts: {
  cite: ExtractedCitation;
  existence: ExistenceResult;
  faithfulness: LayerAssessment;
  interpretation: LayerAssessment;
  relevance: LayerAssessment;
}): Promise<PanelResult> {
  const { cite, existence, faithfulness, interpretation, relevance } = opts;
  return structured({
    schema: PanelResultSchema,
    schemaName: "panel",
    system: SYSTEM,
    prompt: `CITATION: ${cite.caseName} ${cite.citation}  (domain: ${cite.domain})
PROPOSITION ASSERTED: ${cite.propositionInBrief}

LAYERED FINDINGS:
- Existence: ${existence.verdict} (conf ${existence.confidence}) — ${existence.reasoning}
- Faithfulness: ${faithfulness.verdict} — ${faithfulness.detail}
- Interpretation: ${interpretation.verdict} — ${interpretation.detail}
- Relevance/good-law: ${relevance.verdict} — ${relevance.detail}

Convene the 3-reviewer panel and return their independent opinions.`,
    maxTokens: 5000,
  });
}
