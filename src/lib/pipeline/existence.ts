import { structured } from "../anthropic";
import {
  ExistenceResultSchema,
  type ExistenceResult,
  type ExtractedCitation,
  type CorpusMatch,
} from "../types";
import { lookupExternal, type ExternalLookup } from "../nationalArchives";

const SYSTEM = `You are Layer 1 (Existence) of a legal citation verification pipeline.
You decide whether a cited case is REAL or FABRICATED, using two sources of evidence:
  1. The firm's connected local case repository (corpus) — HIGH confidence when matched.
  2. The National Archives "Find Case Law" public database — LOWER confidence secondary source.

CRITICAL CONTEXT about the National Archives source:
- It performs FUZZY FULL-TEXT search and will almost ALWAYS return some results, even for a query that does not exist. The returned results are frequently UNRELATED noise. You must therefore check whether a returned result GENUINELY corresponds to the cited case by matching party names (and year where shown). Do not treat the mere presence of results as confirmation.
- Its coverage is effectively limited to judgments from approximately 2003 ONWARD. It does NOT reliably contain older cases. Therefore, the absence of a PRE-2003 case from the National Archives is NOT evidence of fabrication — many genuine, leading authorities (e.g. 1850s-1990s cases) will simply not appear there.

Decision rules (apply strictly):
- "verified_corpus": a confident corpus match exists (the matched case name/citation clearly corresponds to the cited case).
- "verified_external": no corpus match, but the National Archives returned a result whose party names genuinely correspond to the cited case.
- "fabricated": reserve this for a case that (a) has a RECENT (post-2003) neutral citation such as EWHC/EWCA/UKSC, (b) is absent from the corpus, AND (c) is absent from the National Archives despite NA covering that era — i.e. NA returns only unrelated noise with no genuinely corresponding party names. A recent EWHC/EWCA citation that should appear in NA but does not is the strongest fabrication signal.
- "uncertain": use when evidence is ambiguous — e.g. a weak/partial corpus match; the external API errored; the citation is PRE-2003 and simply absent from both sources (absence does not prove fabrication for old cases); or returned candidates do not clearly correspond.

Be conservative about declaring "fabricated". NEVER declare a pre-2003 citation fabricated merely because it is absent from both sources — use "uncertain" instead. Reserve "fabricated" for recent citations that ought to be indexed but are not.
Set confidence to reflect source quality: corpus matches 0.9-0.98, genuinely corresponding external 0.7-0.85, uncertain 0.3-0.55, confident fabrication of a recent citation 0.8-0.9.

OUTPUT STYLE (both fields are read by a senior partner who is not a technologist):
- "headline": exactly ONE complete, self-contained sentence that conveys the whole conclusion on its own — it must read as a finished thought, never trailing off. This is shown on a compact results card, so make it count. e.g. "Confirmed against the firm's case library — this is the established authority on the point." or "This case could not be found in any available source and appears to be fabricated; verify before filing."
- "reasoning": one or two further sentences with the deeper explanation for the detailed report.
In BOTH fields, write plain complete sentences and NEVER use an ellipsis ("..."). Do NOT mention internal mechanics — never reference the National Archives' coverage dates or pre/post-2003 indexing, the repository's matching/threshold internals, fuzzy search, or API behaviour.`;

export async function checkExistence(
  cite: ExtractedCitation,
  corpusMatch: CorpusMatch | null
): Promise<{ result: ExistenceResult; external: ExternalLookup }> {
  const external = await lookupExternal(cite.caseName, cite.citation);

  const corpusBlock = corpusMatch
    ? `CORPUS MATCH (best candidate from local repository):
  matched file: ${corpusMatch.fileName}
  matched case name: ${corpusMatch.caseName}
  matched neutral citation: ${corpusMatch.neutralCitation ?? "n/a"}
  fuzzy score (0-1): ${corpusMatch.score}`
    : `CORPUS MATCH: none — no file in the local repository scored above the match threshold.`;

  const yearMatch = cite.citation.match(/(\d{4})/);
  const year = yearMatch ? Number(yearMatch[1]) : null;
  const yearNote =
    year == null
      ? "Citation year could not be parsed."
      : year < 2003
        ? `Citation year ${year} is PRE-2003, so the National Archives is NOT expected to contain it; absence there is uninformative.`
        : `Citation year ${year} is post-2003, so a genuine case SHOULD appear in the National Archives.`;

  const externalBlock =
    external.status === "error"
      ? `NATIONAL ARCHIVES: lookup ERRORED (network/timeout). Absence is NOT established.`
      : external.status === "not_found"
        ? `NATIONAL ARCHIVES: returned ZERO results for the query "${external.query}".`
        : `NATIONAL ARCHIVES: returned ${external.hits.length} fuzzy full-text result(s) (these may be UNRELATED noise — check party-name correspondence):\n${external.hits
            .map((h) => `  - ${h.title}${h.cite ? ` [${h.cite}]` : ""}`)
            .join("\n")}`;

  const result = await structured({
    schema: ExistenceResultSchema,
    schemaName: "existence",
    system: SYSTEM,
    prompt: `CITED CASE (as it appears in the associate's brief):
  case name: ${cite.caseName}
  citation: ${cite.citation}
  proposition asserted: ${cite.propositionInBrief}

${corpusBlock}

${externalBlock}

COVERAGE NOTE: ${yearNote}

Decide the existence verdict. Judge whether each source's candidate genuinely corresponds to the cited case (matching party names and, where available, citation/year). Then output the verdict, confidence, which source matched, the matched reference string (or null), a one-sentence complete "headline", and the fuller "reasoning".`,
    maxTokens: 4000,
  });

  return { result, external };
}
