// National Archives "Find Case Law" — secondary, lower-confidence existence source.
// https://caselaw.nationalarchives.gov.uk  (public Atom search feed)

export interface ExternalLookup {
  status: "found" | "not_found" | "error";
  hits: { title: string; cite: string | null; url: string | null }[];
  query: string;
}

const BASE = "https://caselaw.nationalarchives.gov.uk/atom.xml";

function decode(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function parseAtom(xml: string): ExternalLookup["hits"] {
  const hits: ExternalLookup["hits"] = [];
  const entries = xml.split(/<entry[\s>]/i).slice(1);
  for (const e of entries) {
    const titleMatch = e.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const linkMatch = e.match(/<link[^>]*href="([^"]+)"/i);
    const citeMatch = e.match(/<tna:cite[^>]*>([\s\S]*?)<\/tna:cite>/i);
    if (titleMatch) {
      hits.push({
        title: decode(titleMatch[1].replace(/<[^>]+>/g, "")),
        cite: citeMatch ? decode(citeMatch[1]) : null,
        url: linkMatch ? linkMatch[1] : null,
      });
    }
  }
  return hits;
}

export async function lookupExternal(
  caseName: string,
  citation: string
): Promise<ExternalLookup> {
  const query = `${caseName} ${citation}`.trim();
  const url = `${BASE}?query=${encodeURIComponent(query)}&per_page=5`;
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/atom+xml" },
    });
    clearTimeout(t);
    if (!res.ok) return { status: "error", hits: [], query };
    const xml = await res.text();
    const hits = parseAtom(xml);
    return { status: hits.length ? "found" : "not_found", hits, query };
  } catch {
    return { status: "error", hits: [], query };
  }
}
