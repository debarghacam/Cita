import { structured } from "../anthropic";
import { ExtractionResultSchema, type ExtractionResult } from "../types";

const SYSTEM = `You are a meticulous legal citation extractor working for a law firm partner who is checking an associate's brief.
Your job is Layer 0 of a verification pipeline: identify EVERY case authority cited in the brief and, for each, capture exactly what the brief claims it stands for.

Rules:
- Extract only CASE citations (named authorities with parties, e.g. "Lumley v Gye"). Ignore statutes, articles, and textbooks.
- For each citation, capture the precise proposition the brief attributes to it — quote or tightly paraphrase the brief's own words. Do NOT add your own legal knowledge.
- If the brief gives a direct quotation attributed to the case, capture it verbatim in briefQuote.
- Capture any pinpoint (paragraph/page) reference if present.
- If the same case is cited multiple times for different propositions, create one entry capturing the principal proposition, noting others in contextSnippet.
- Classify each into the best-fitting legal domain.
- Produce a short stable id slug from the party names.`;

export async function extractCitations(
  briefText: string
): Promise<ExtractionResult> {
  return structured({
    schema: ExtractionResultSchema,
    schemaName: "extraction",
    system: SYSTEM,
    prompt: `Here is the full text of the associate's brief. Extract all case citations.\n\n--- BRIEF START ---\n${briefText}\n--- BRIEF END ---`,
    maxTokens: 16000,
  });
}
