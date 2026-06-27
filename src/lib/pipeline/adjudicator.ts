import { structured } from "../anthropic";
import {
  AdjudicationSchema,
  type Adjudication,
  type ExtractedCitation,
  type ExistenceResult,
  type LayerAssessment,
  type PanelResult,
} from "../types";

const SYSTEM = `You are the ADJUDICATOR — the final decision-maker reconciling the layered checks and the reviewer panel into a single verdict the partner will act on.
Apply this precedence:
- If existence is "fabricated", the final verdict is "fail" regardless of other layers (you cannot rely on a non-existent case). Headline must say the case appears fabricated.
- If existence is "uncertain", the verdict cannot be better than "warning".
- Otherwise weigh faithfulness, interpretation, relevance and the panel. Any "fail" in faithfulness or interpretation generally means final "fail". A "warning" anywhere caps the result at "warning" unless clearly minor.
- "abstain" layers do not improve or worsen the verdict; note reduced certainty.
Final verdict meaning for the partner: pass = rely as filed; warning = usable but fix/verify before filing; fail = do not rely, must be corrected.
Write a crisp partner-facing headline and a rationale that reconciles the evidence.`;

export function adjudicate(opts: {
  cite: ExtractedCitation;
  existence: ExistenceResult;
  faithfulness: LayerAssessment;
  interpretation: LayerAssessment;
  relevance: LayerAssessment;
  panel: PanelResult;
}): Promise<Adjudication> {
  const { cite, existence, faithfulness, interpretation, relevance, panel } =
    opts;
  return structured({
    schema: AdjudicationSchema,
    schemaName: "adjudication",
    system: SYSTEM,
    prompt: `CITATION: ${cite.caseName} ${cite.citation}
PROPOSITION: ${cite.propositionInBrief}

LAYERS:
- Existence: ${existence.verdict} (conf ${existence.confidence}) — ${existence.reasoning}
- Faithfulness: ${faithfulness.verdict} — ${faithfulness.summary}
- Interpretation: ${interpretation.verdict} — ${interpretation.summary}
- Relevance/good-law: ${relevance.verdict} — ${relevance.summary}

PANEL OPINIONS:
${panel.opinions
  .map(
    (o) => `- ${o.reviewer}: ${o.verdict} (conf ${o.confidence}) — ${o.opinion}`
  )
  .join("\n")}

Produce the final adjudication.`,
    maxTokens: 4000,
  });
}
