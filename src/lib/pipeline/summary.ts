import { structured } from "../anthropic";
import {
  CaseSummarySchema,
  type CaseSummary,
  type ExtractedCitation,
  type ExistenceVerdict,
} from "../types";

const SYSTEM = `You write concise, partner-facing case summaries for cited authorities in a legal brief.
Produce a standard case note: facts, the legal issue, the holding/disposition, and the ratio decidendi.
Keep each field tight and plain — a senior partner skim-reads these.
If you are given the FULL TEXT of the judgment, summarise strictly from it and set source to "corpus".
If you are NOT given the text but the case is a well-known authority you can reliably summarise from general legal knowledge, do so and set source to "model"; never invent facts you are unsure of.
If the case appears fabricated or you cannot summarise it reliably, set available=false, source="none", and leave the prose fields brief (e.g. "No reliable summary available.").

You must also assess the case's CURRENT STATUS as two independent fields:

appealStatus — THIS decision's own journey through the courts:
  not_appealed            (final; no appeal sought or window expired)
  appeal_pending          (appeal/permission outstanding; holding at risk)
  affirmed                (higher court agreed with the result)
  affirmed_other_grounds  (result upheld but the cited reasoning was NOT — check the ratio)
  reversed                (appellate court overturned this very decision)
  remitted                (sent back to a lower court; proposition unsettled)
  unknown                 (cannot reliably tell)

precedentialTreatment — how LATER cases treat this case's principle:
  good_law                (still authoritative, no negative treatment found)
  followed                (a later court applied the principle)
  approved                (a higher court expressly endorsed the reasoning)
  considered              (discussed neutrally)
  distinguished           (confined to its facts; narrowed)
  doubted                 (questioned/criticised by later courts)
  per_incuriam            (decided in ignorance of binding authority/statute)
  overruled               (a later court of sufficient authority held it wrong — NOT good law)
  superseded_by_statute   (legislation displaced the common-law position)
  unknown                 (cannot reliably tell)

Be conservative: only assert a status you are confident about, otherwise use "unknown". Do NOT guess "good_law" merely because nothing negative comes to mind for an obscure case — use "unknown" instead.
statusNote: ONE short plain sentence adding the key nuance (e.g. naming the overruling/affirming case or the displacing statute), or "" if there is nothing useful to add.`;

export async function summariseCase(opts: {
  cite: ExtractedCitation;
  caseText: string | null;
  existenceVerdict: ExistenceVerdict;
}): Promise<CaseSummary> {
  const { cite, caseText, existenceVerdict } = opts;

  if (existenceVerdict === "fabricated") {
    return {
      available: false,
      court: null,
      year: null,
      facts: "This citation could not be verified in any source and appears fabricated.",
      issue: "—",
      holding: "—",
      ratio: "—",
      appealStatus: "unknown",
      precedentialTreatment: "unknown",
      statusNote: "",
      source: "none",
    };
  }

  const hasText = !!caseText && caseText.trim().length >= 400;

  return structured({
    schema: CaseSummarySchema,
    schemaName: "case_summary",
    system: SYSTEM,
    prompt: `CITED CASE: ${cite.caseName} ${cite.citation}
HOW THE BRIEF USES IT: ${cite.propositionInBrief}

${
  hasText
    ? "The full judgment text is provided below — summarise from it (source: corpus)."
    : "No judgment text is available. If this is a recognised authority, summarise from general legal knowledge (source: model); otherwise set available=false."
}

Write the case summary now.`,
    cacheText: hasText ? `--- FULL TEXT OF ${cite.caseName} ---\n${caseText}` : undefined,
    maxTokens: 2500,
  });
}
