import { z } from "zod";
import { structured } from "../anthropic";
import type { ReviewRecord } from "../types";

// A tracked change: an EXACT substring of the brief to be replaced.
const TrackedEditSchema = z.object({
  find: z
    .string()
    .describe("The EXACT text as it currently appears in the brief (verbatim)"),
  replace: z.string().describe("The corrected text to substitute in"),
  reason: z
    .string()
    .describe("Short reason, e.g. 'citation format' / 'case-name spelling'"),
});

const EditPlanSchema = z.object({
  edits: z.array(TrackedEditSchema),
});
export type TrackedEdit = z.infer<typeof TrackedEditSchema>;

const SYSTEM = `You are a meticulous legal proof-reader preparing tracked-change corrections on a brief.
You ONLY propose mechanical corrections of these kinds:
  1. Citation FORMATTING (e.g. spacing, brackets, reporter abbreviations, neutral-citation style).
  2. Case-NAME SPELLING (party names misspelled relative to the correct authority).
  3. GRAMMAR/typos in the immediate sentence introducing a citation.
You MUST NOT rewrite legal argument, change meaning, or comment on whether a case is correctly used (that is handled separately).
Each "find" MUST be an EXACT, verbatim substring copied from the brief text — long enough to be unique — so it can be located and replaced. If you are not confident a correction is needed, omit it. Return an empty list if nothing needs fixing.`;

export async function proposeEdits(
  review: ReviewRecord,
  text: string
): Promise<TrackedEdit[]> {
  if (!text || text.trim().length === 0) return [];
  const citeList = review.citations
    .map(
      (c) =>
        `- ${c.extracted.caseName} ${c.extracted.citation} (existence: ${c.existence.verdict})`
    )
    .join("\n");

  try {
    const plan = await structured({
      schema: EditPlanSchema,
      schemaName: "edit_plan",
      system: SYSTEM,
      prompt: `BRIEF TEXT:
"""
${text}
"""

CITATIONS DETECTED (for context — only fix formatting/spelling/grammar, not substance):
${citeList}

Propose tracked-change corrections. Remember: each "find" must be a verbatim substring of the brief above.`,
      maxTokens: 4000,
    });

    // Keep only edits whose "find" actually occurs in the brief and changes something.
    return plan.edits.filter(
      (e) => e.find.length > 0 && e.find !== e.replace && text.includes(e.find)
    );
  } catch {
    return [];
  }
}
