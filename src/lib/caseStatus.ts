import type { AppealStatus, PrecedentialTreatment } from "./types";

// Visual tone for the colour-coded status slot.
//   good    → green  (safe to rely on)
//   caution → amber  (rely with care; check the note)
//   bad     → red    (do not rely as authority)
//   neutral → grey   (unknown / purely neutral treatment)
export type StatusTone = "good" | "caution" | "bad" | "neutral";

export const APPEAL_LABEL: Record<AppealStatus, string> = {
  not_appealed: "Not appealed — final",
  appeal_pending: "Appeal pending",
  affirmed: "Affirmed on appeal",
  affirmed_other_grounds: "Affirmed on other grounds",
  reversed: "Reversed on appeal",
  remitted: "Remitted to lower court",
  unknown: "Appeal status unknown",
};

export const APPEAL_TONE: Record<AppealStatus, StatusTone> = {
  not_appealed: "good",
  appeal_pending: "caution",
  affirmed: "good",
  affirmed_other_grounds: "caution", // result upheld but cited reasoning was not
  reversed: "bad",
  remitted: "caution",
  unknown: "neutral",
};

export const TREATMENT_LABEL: Record<PrecedentialTreatment, string> = {
  good_law: "Good law",
  followed: "Followed",
  approved: "Approved",
  considered: "Considered",
  distinguished: "Distinguished",
  doubted: "Doubted",
  per_incuriam: "Per incuriam",
  overruled: "Overruled",
  superseded_by_statute: "Superseded by statute",
  unknown: "Treatment unknown",
};

export const TREATMENT_TONE: Record<PrecedentialTreatment, StatusTone> = {
  good_law: "good",
  followed: "good",
  approved: "good",
  considered: "neutral",
  distinguished: "caution",
  doubted: "caution",
  per_incuriam: "caution",
  overruled: "bad",
  superseded_by_statute: "caution",
  unknown: "neutral",
};

// Tolerant lookups: older stored summaries predate these fields.
export function appealStatusOf(s: {
  appealStatus?: AppealStatus;
}): AppealStatus {
  return s.appealStatus ?? "unknown";
}

export function treatmentOf(s: {
  precedentialTreatment?: PrecedentialTreatment;
}): PrecedentialTreatment {
  return s.precedentialTreatment ?? "unknown";
}
