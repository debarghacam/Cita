import type { CitationResult } from "./types";

export type Category = "correct" | "misapplied" | "nonexistent";

export interface CategoryMeta {
  key: Category;
  label: string;
  cls: string; // maps to verdict colour classes: pass / warning / fail
}

export const CATEGORIES: CategoryMeta[] = [
  { key: "correct", label: "Verified & Correctly Used", cls: "pass" },
  { key: "misapplied", label: "Misapplied or Misconstrued", cls: "warning" },
  { key: "nonexistent", label: "Non-existent or Fabricated", cls: "fail" },
];

/**
 * Three-way display bucket for a citation:
 *  - nonexistent (red): the case itself does not exist (fabricated).
 *  - correct (green): exists AND is used correctly (final verdict pass).
 *  - misapplied (yellow): exists but is misused, doubtful, or unverifiable.
 */
export function categoryOf(c: CitationResult): Category {
  if (c.existence.verdict === "fabricated") return "nonexistent";
  if (c.adjudication.finalVerdict === "pass") return "correct";
  return "misapplied";
}

export function categoryCounts(
  citations: CitationResult[]
): Record<Category, number> {
  const counts: Record<Category, number> = {
    correct: 0,
    misapplied: 0,
    nonexistent: 0,
  };
  for (const c of citations) counts[categoryOf(c)]++;
  return counts;
}
