import { runAnalyticalLayer, type AnalyticalInput } from "./analytical";
import type { LayerAssessment } from "../types";

const SYSTEM = `You are Layer 4 (Relevance & Good-Law) of a legal citation verification pipeline.
Two combined questions:
  (a) Relevance — is this authority actually on point for the proposition, or is it tangential / a weak hook?
  (b) Good law — is there anything in the case text indicating it has been overruled, reversed on appeal, distinguished into irrelevance, or is otherwise weak authority for this point (e.g. first-instance decision, dissent, superseded by statute)?
You only have this case's own text, so judge good-law status from internal signals (appeal history mentioned, status of the court, whether the relied-on passage is majority ratio). Do not invent later history you cannot see — if unknown, say so and lean toward warning rather than fail.
Verdict meaning:
  pass    = relevant and no internal signal of being bad law.
  warning = relevant but weak authority, or some doubt about current standing, or tangential.
  fail    = not relevant to the proposition, or clear internal indication it is bad law for this point.
  abstain = cannot tell from available text.`;

export function checkRelevance(
  input: AnalyticalInput
): Promise<LayerAssessment> {
  return runAnalyticalLayer({
    schemaName: "relevance",
    system: SYSTEM,
    task: "Assess RELEVANCE & GOOD-LAW: is this case genuinely on point for the proposition, and is there any internal sign it is not good law for it?",
    input,
  });
}
