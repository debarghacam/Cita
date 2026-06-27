import type {
  ExistenceResult,
  LayerAssessment,
  PanelResult,
  Adjudication,
} from "../types";

/**
 * Deterministic confidence score (0-1) blending:
 *  - the adjudicator's own confidence,
 *  - existence-layer confidence,
 *  - the non-abstaining analytical layers' confidence,
 *  - panel agreement (consensus raises confidence, disagreement lowers it).
 * Abstaining layers reduce certainty by widening the unknown.
 */
export function computeConfidence(opts: {
  existence: ExistenceResult;
  layers: LayerAssessment[];
  panel: PanelResult;
  adjudication: Adjudication;
}): number {
  const { existence, layers, panel, adjudication } = opts;

  const active = layers.filter((l) => l.verdict !== "abstain");
  const layerConf = active.length
    ? active.reduce((s, l) => s + l.confidence, 0) / active.length
    : 0.4; // all abstained → inherently uncertain

  // Panel agreement: fraction sharing the modal verdict.
  let agreement = 1;
  if (panel.opinions.length > 0) {
    const counts: Record<string, number> = {};
    for (const o of panel.opinions) counts[o.verdict] = (counts[o.verdict] ?? 0) + 1;
    const modal = Math.max(...Object.values(counts));
    agreement = modal / panel.opinions.length;
  }

  const abstainPenalty = 1 - 0.12 * layers.filter((l) => l.verdict === "abstain").length;

  const blended =
    0.4 * adjudication.confidence +
    0.25 * existence.confidence +
    0.2 * layerConf +
    0.15 * agreement;

  const score = blended * Math.max(0.5, abstainPenalty);
  return Number(Math.min(1, Math.max(0, score)).toFixed(3));
}
