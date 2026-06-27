import { readdir } from "node:fs/promises";
import path from "node:path";
import type { CorpusMatch } from "./types";
import { extractPdf } from "./pdf";

export interface CorpusEntry {
  caseId: string;
  fileName: string;
  filePath: string;
  caseName: string; // human-readable, derived from filename
  neutralCitation: string | null;
  tokens: Set<string>; // significant party-name tokens for matching
}

export interface CorpusIndex {
  dir: string;
  entries: CorpusEntry[];
}

// Words that carry no discriminating power when matching case names.
const STOPWORDS = new Set([
  "v",
  "vs",
  "and",
  "another",
  "others",
  "or",
  "the",
  "of",
  "a",
  "an",
  "ltd",
  "limited",
  "plc",
  "co",
  "company",
  "inc",
  "incorporated",
  "llc",
  "llp",
  "sa",
  "nv",
  "bv",
  "case",
  "law",
  "caselaw",
  "uk",
  "nondevolved",
  "england",
  "wales",
  "scotland",
  "canadian",
  "no",
  "et",
  "al",
  "pauper",
  "as",
  "in",
  "re",
  "on",
  "for",
  "from",
]);

// Reporter / neutral-citation patterns we recognise inside filenames.
const CITATION_RE =
  /(\[\d{4}\]\s*[A-Z][A-Za-z]*\s*[A-Z]*\s*\d+|\(\d{4}\)\s*\d*\s*[A-Z][A-Za-z&]+\s*\d+|\[\d{4}\]\s*\d*\s*[A-Z][A-Za-z]+\s*\d+)/;

function tokenize(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/\.pdf$/i, "")
      .replace(/[\[\]()]/g, " ")
      .replace(/[^a-z0-9&\s-]/g, " ")
      .split(/[\s-]+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 1 && !STOPWORDS.has(t) && !/^\d+$/.test(t))
  );
}

function deriveCaseName(fileName: string): string {
  let base = fileName.replace(/\.pdf$/i, "");
  // Strip an embedded citation/date tail for readability.
  base = base.replace(/\s*[\[(]\d{4}[\])].*$/, (m) => m); // keep, handled below
  // Slugified files use hyphens; convert to spaces and title-case-ish.
  if (!base.includes(" ") && base.includes("-")) {
    base = base.replace(/-/g, " ");
    base = base
      .replace(/\buk nondevolved case law\b/i, "")
      .replace(/\bengland\s*wales case law\b/i, "")
      .replace(/\bcanadian caselaw\b/i, "")
      .replace(/\bcase law\b/i, "")
      .trim();
  }
  return base.replace(/\s{2,}/g, " ").trim();
}

function deriveCitation(fileName: string): string | null {
  const m = fileName.match(CITATION_RE);
  return m ? m[0].replace(/\s{2,}/g, " ").trim() : null;
}

export async function buildCorpusIndex(dir: string): Promise<CorpusIndex> {
  let files: string[] = [];
  try {
    files = await readdir(dir);
  } catch {
    throw new Error(`Cannot read corpus folder: ${dir}`);
  }
  const pdfs = files.filter((f) => f.toLowerCase().endsWith(".pdf"));
  const entries: CorpusEntry[] = pdfs.map((fileName) => {
    const caseName = deriveCaseName(fileName);
    return {
      caseId: fileName.replace(/\.pdf$/i, "").toLowerCase(),
      fileName,
      filePath: path.join(dir, fileName),
      caseName,
      neutralCitation: deriveCitation(fileName),
      tokens: tokenize(fileName),
    };
  });
  return { dir, entries };
}

function normCite(s: string | null): string {
  return (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Token-overlap (Jaccard-ish) score weighted toward query coverage. */
function scoreEntry(
  queryTokens: Set<string>,
  queryCite: string,
  entry: CorpusEntry
): number {
  let overlap = 0;
  for (const t of queryTokens) if (entry.tokens.has(t)) overlap++;
  const coverage = queryTokens.size ? overlap / queryTokens.size : 0;
  const union = new Set([...queryTokens, ...entry.tokens]).size;
  const jaccard = union ? overlap / union : 0;
  let score = 0.7 * coverage + 0.3 * jaccard;

  // Strong boost when the neutral citation matches.
  if (queryCite && entry.neutralCitation) {
    const ec = normCite(entry.neutralCitation);
    if (ec && (ec.includes(queryCite) || queryCite.includes(ec))) {
      score = Math.min(1, score + 0.4);
    }
  }
  return score;
}

export function matchCitation(
  index: CorpusIndex,
  caseName: string,
  citation: string
): CorpusMatch | null {
  const queryTokens = tokenize(`${caseName} ${citation}`);
  const queryCite = normCite(citation);
  let best: { entry: CorpusEntry; score: number } | null = null;
  for (const entry of index.entries) {
    const score = scoreEntry(queryTokens, queryCite, entry);
    if (!best || score > best.score) best = { entry, score };
  }
  if (!best || best.score < 0.34) return null;
  return {
    caseId: best.entry.caseId,
    fileName: best.entry.fileName,
    caseName: best.entry.caseName,
    neutralCitation: best.entry.neutralCitation,
    score: Number(best.score.toFixed(3)),
  };
}

const TEXT_CACHE = new Map<string, string>();

export async function loadCaseText(entryPath: string): Promise<string> {
  const cached = TEXT_CACHE.get(entryPath);
  if (cached !== undefined) return cached;
  const { text } = await extractPdf(entryPath);
  TEXT_CACHE.set(entryPath, text);
  return text;
}

export function entryByCaseId(
  index: CorpusIndex,
  caseId: string
): CorpusEntry | null {
  return index.entries.find((e) => e.caseId === caseId) ?? null;
}
