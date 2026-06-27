import { runAnalyticalLayer, type AnalyticalInput } from "./analytical";
import type { LayerAssessment } from "../types";

const SYSTEM = `You are Layer 2 (Faithfulness / Quotation accuracy) of a legal citation verification pipeline.
Your sole question: does the case actually CONTAIN what the brief attributes to it?
- If the brief gives a direct quotation, verify it appears in the case text, accurately and in context (not stitched together or altered).
- If the brief paraphrases, verify the case text actually supports that the case said/held this.
Verdict meaning:
  pass    = the quotation/attribution is present and accurate.
  warning = broadly supported but with inaccuracies (misquote, wrong pinpoint, out-of-context, paraphrase that overstates).
  fail    = the quotation/attribution does NOT appear in the case at all, or is materially fabricated/altered.
  abstain = cannot tell from available text.`;

export function checkFaithfulness(
  input: AnalyticalInput
): Promise<LayerAssessment> {
  return runAnalyticalLayer({
    schemaName: "faithfulness",
    system: SYSTEM,
    task: "Assess FAITHFULNESS: is the quotation or attribution actually found in this case, accurately and in context?",
    input,
  });
}
