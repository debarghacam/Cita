import { runAnalyticalLayer, type AnalyticalInput } from "./analytical";
import type { LayerAssessment } from "../types";

const SYSTEM = `You are Layer 3 (Interpretation / Characterisation) of a legal citation verification pipeline.
Your question: is the brief's CHARACTERISATION of the case a fair and accurate reading of what the case actually decided?
Look for mischaracterisation: citing a case for a proposition it does not support, overstating the holding, treating dicta as ratio, ignoring that the point was decided on different facts, or attributing a legal principle the case did not establish.
Verdict meaning:
  pass    = the brief's characterisation fairly reflects the case's actual holding/reasoning.
  warning = partially accurate but overstated, imprecise, or relies on dicta presented as binding ratio.
  fail    = the brief mischaracterises the case — it does not stand for the asserted proposition (e.g. wrong category of damages, wrong legal test, opposite outcome).
  abstain = cannot tell from available text.`;

export function checkInterpretation(
  input: AnalyticalInput
): Promise<LayerAssessment> {
  return runAnalyticalLayer({
    schemaName: "interpretation",
    system: SYSTEM,
    task: "Assess INTERPRETATION: does this case genuinely stand for the proposition the brief claims, or is it mischaracterised?",
    input,
  });
}
