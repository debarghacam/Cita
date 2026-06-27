import type { ReviewRecord } from "../types";
import { categoryOf } from "../category";

export interface CommentItem {
  anchors: string[]; // candidate substrings to attach to (first match wins)
  text: string;
}

// Candidate anchor texts for a citation, most-specific first. The case name is
// preferred; the neutral citation is a robust fallback (stable, contiguous);
// the first party name is a last resort.
export function anchorCandidates(caseName: string, citation: string): string[] {
  const cands = [caseName];
  if (citation && citation.trim().length >= 4) cands.push(citation.trim());
  const firstParty = caseName.split(/\s+v\.?\s+/i)[0]?.trim();
  if (firstParty && firstParty !== caseName) cands.push(firstParty);
  return cands.filter((s) => s.length >= 3);
}

// One margin comment per problematic citation (correctly-used ones are ignored).
export function commentItemsFor(review: ReviewRecord): CommentItem[] {
  const out: CommentItem[] = [];
  for (const c of review.citations) {
    const cat = categoryOf(c);
    if (cat === "correct") continue;

    const lines: string[] = [];
    lines.push(
      cat === "nonexistent"
        ? "Non-existent / fabricated citation."
        : "Misapplied or misconstrued."
    );
    if (c.adjudication.headline) lines.push(c.adjudication.headline);
    if (c.adjudication.rationale) lines.push(c.adjudication.rationale);
    if (c.suggestion.needsStronger && c.suggestion.suggestions.length > 0) {
      const s = c.suggestion.suggestions[0];
      lines.push(
        `Suggested authority: ${s.caseName} ${s.citation} — ${s.rationale}`
      );
    }
    out.push({
      anchors: anchorCandidates(c.extracted.caseName, c.extracted.citation),
      text: lines.join("\n\n"),
    });
  }
  return out;
}
