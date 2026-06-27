import { z } from "zod";
import { structured } from "../anthropic";
import {
  AppealStatusEnum,
  PrecedentialTreatmentEnum,
  type AppealStatus,
  type PrecedentialTreatment,
  type ExtractedCitation,
  type ExistenceVerdict,
} from "../types";
import { loadCaseText, type CorpusIndex } from "../corpus";
import { lookupExternal } from "../nationalArchives";

export interface CaseStatus {
  appealStatus: AppealStatus;
  precedentialTreatment: PrecedentialTreatment;
  statusNote: string;
}

const UNKNOWN: CaseStatus = {
  appealStatus: "unknown",
  precedentialTreatment: "unknown",
  statusNote: "",
};

const CaseStatusSchema = z.object({
  appealStatus: AppealStatusEnum,
  precedentialTreatment: PrecedentialTreatmentEnum,
  statusNote: z
    .string()
    .describe(
      "ONE short, plain sentence naming the key later case/statute, or '' if nothing useful."
    ),
});

// Words that flag how a later judgment treats an earlier authority.
const TREATMENT_CUES =
  /\b(overrul|disapprov|distinguish|doubt|not good law|per incuriam|wrongly decided|follow|applied|approv|affirm|revers|upheld|remit|superseded)/i;

// Appeal-posture cues in the case's OWN text.
const APPEAL_CUES =
  /\b(on appeal from|appeal (?:dismissed|allowed|is dismissed|is allowed)|the court of appeal|the supreme court|the house of lords|leave to appeal|permission to appeal)\b/i;

function caseNameVariants(caseName: string): string[] {
  const base = caseName.trim();
  const variants = new Set<string>([base]);
  variants.add(base.replace(/\s+v\.?\s+/i, " v "));
  variants.add(base.replace(/\s+v\.?\s+/i, " v. "));
  return [...variants].filter((s) => s.length >= 5);
}

function windowAround(text: string, at: number, len: number): string {
  const start = Math.max(0, at - 180);
  const end = Math.min(text.length, at + len + 180);
  return text
    .slice(start, end)
    .replace(/\s+/g, " ")
    .trim();
}

// Scan OTHER corpus cases for mentions of this case, capturing the surrounding
// sentence and noting any treatment cue. Capped to keep the prompt tight.
async function corpusTreatmentEvidence(
  index: CorpusIndex,
  selfCaseId: string,
  caseName: string,
  maxSnippets = 8
): Promise<string[]> {
  const variants = caseNameVariants(caseName);
  const lowerVariants = variants.map((v) => v.toLowerCase());
  const snippets: string[] = [];

  for (const entry of index.entries) {
    if (entry.caseId === selfCaseId) continue;
    if (snippets.length >= maxSnippets) break;
    let text: string;
    try {
      text = await loadCaseText(entry.filePath);
    } catch {
      continue;
    }
    if (!text || text.length < 200) continue;
    const lower = text.toLowerCase();
    for (let vi = 0; vi < lowerVariants.length; vi++) {
      const at = lower.indexOf(lowerVariants[vi]);
      if (at >= 0) {
        const ctx = windowAround(text, at, variants[vi].length);
        const flagged = TREATMENT_CUES.test(ctx) ? " [treatment language present]" : "";
        snippets.push(`From "${entry.caseName}": …${ctx}…${flagged}`);
        break; // one snippet per citing case is enough
      }
    }
  }
  return snippets;
}

// Cues about this decision's OWN appellate posture, from its own text.
function ownAppealCues(caseText: string | null): string[] {
  if (!caseText) return [];
  const cues: string[] = [];
  const lower = caseText.toLowerCase();
  let from = 0;
  while (cues.length < 4) {
    const m = APPEAL_CUES.exec(caseText.slice(from));
    if (!m || m.index == null) break;
    const at = from + m.index;
    cues.push(windowAround(caseText, at, m[0].length));
    from = at + m[0].length;
    if (from >= caseText.length) break;
  }
  void lower;
  return cues;
}

const SYSTEM = `You determine the CURRENT STATUS of a cited legal authority, strictly from the EVIDENCE provided. You output two independent fields.

appealStatus — THIS decision's own journey through the courts:
  not_appealed            (final; no appeal sought or window expired)
  appeal_pending          (appeal/permission outstanding; holding at risk)
  affirmed                (a higher court agreed with the result)
  affirmed_other_grounds  (result upheld but the cited reasoning was NOT — check the ratio)
  reversed                (an appellate court overturned this very decision)
  remitted                (sent back to a lower court; proposition unsettled)
  unknown                 (the evidence does not establish this)

precedentialTreatment — how LATER cases treat this case's principle:
  good_law                (still authoritative; later cases cite it without negative treatment)
  followed                (a later court applied the principle)
  approved                (a higher court expressly endorsed the reasoning)
  considered              (discussed neutrally)
  distinguished           (confined to its facts; narrowed)
  doubted                 (questioned/criticised by later courts)
  per_incuriam            (decided in ignorance of binding authority/statute)
  overruled               (a later court of sufficient authority held it wrong — NOT good law)
  superseded_by_statute   (legislation displaced the common-law position)
  unknown                 (the evidence does not establish this)

RULES:
- Ground every non-"unknown" answer in the EVIDENCE. If the corpus snippets or National Archives results show a later case treating this authority, classify accordingly and NAME that later case in statusNote.
- You MAY use well-established legal knowledge for famous authorities, but only assert a status you are genuinely confident about; otherwise use "unknown".
- Negative treatment (overruled/reversed/superseded) requires clear support — do not infer it speculatively.
- If later cases simply cite the authority approvingly or apply it, "followed" or "good_law" is appropriate.
- statusNote: ONE short plain sentence (e.g. "Followed by the Supreme Court in X" or "Overruled by Y"), or "" if there is nothing concrete to add.`;

export async function assessCaseStatus(opts: {
  cite: ExtractedCitation;
  caseText: string | null;
  existenceVerdict: ExistenceVerdict;
  index: CorpusIndex;
  selfCaseId: string | null;
}): Promise<CaseStatus> {
  const { cite, caseText, existenceVerdict, index, selfCaseId } = opts;

  // Nothing to assess for a fabricated citation.
  if (existenceVerdict === "fabricated") return UNKNOWN;

  // Gather grounding evidence in parallel: corpus subsequent-treatment scan +
  // National Archives later-citation lookup + this case's own appeal cues.
  const [corpusSnippets, external] = await Promise.all([
    corpusTreatmentEvidence(index, selfCaseId ?? "", cite.caseName),
    lookupExternal(cite.caseName, ""),
  ]);
  const ownCues = ownAppealCues(caseText);

  const corpusBlock = corpusSnippets.length
    ? `SUBSEQUENT TREATMENT IN THE FIRM'S REPOSITORY (later cases that mention this authority):\n${corpusSnippets
        .map((s) => `  - ${s}`)
        .join("\n")}`
    : `SUBSEQUENT TREATMENT IN THE FIRM'S REPOSITORY: no later case in the repository mentions this authority.`;

  const naBlock =
    external.status === "found" && external.hits.length
      ? `NATIONAL ARCHIVES (judgments mentioning this authority — may include the case itself and unrelated noise):\n${external.hits
          .map((h) => `  - ${h.title}${h.cite ? ` [${h.cite}]` : ""}`)
          .join("\n")}`
      : `NATIONAL ARCHIVES: no clearly relevant later judgments returned.`;

  const ownBlock = ownCues.length
    ? `THIS CASE'S OWN TEXT — appeal-posture cues:\n${ownCues
        .map((s) => `  - …${s}…`)
        .join("\n")}`
    : `THIS CASE'S OWN TEXT: no explicit appeal-posture language detected.`;

  try {
    const status = await structured({
      schema: CaseStatusSchema,
      schemaName: "case_status",
      system: SYSTEM,
      prompt: `CITED AUTHORITY: ${cite.caseName} ${cite.citation}

${corpusBlock}

${naBlock}

${ownBlock}

From the evidence above (supplemented only by well-established knowledge you are confident in), classify appealStatus and precedentialTreatment, and write statusNote.`,
      maxTokens: 1500,
    });
    return status;
  } catch {
    return UNKNOWN;
  }
}
