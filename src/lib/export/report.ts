import type { ReviewRecord, CitationResult, LayerAssessment } from "../types";
import { categoryOf, categoryCounts, CATEGORIES } from "../category";
import {
  APPEAL_LABEL,
  APPEAL_TONE,
  TREATMENT_LABEL,
  TREATMENT_TONE,
  appealStatusOf,
  treatmentOf,
  type StatusTone,
} from "../caseStatus";

const TONE_COLOR: Record<StatusTone, string> = {
  good: "#2f8a5b",
  caution: "#b97e1a",
  bad: "#c0392b",
  neutral: "#6b7280",
};
const TONE_BG: Record<StatusTone, string> = {
  good: "#eef7f1",
  caution: "#fbf3e3",
  bad: "#fbeceb",
  neutral: "#f3f4f6",
};

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const CAT_COLOR: Record<string, string> = {
  correct: "#2f8a5b",
  misapplied: "#b97e1a",
  nonexistent: "#c0392b",
};
const CAT_BG: Record<string, string> = {
  correct: "#eef7f1",
  misapplied: "#fbf3e3",
  nonexistent: "#fbeceb",
};

function statusBadge(label: string, tone: StatusTone): string {
  return `<span class="stbadge" style="color:${TONE_COLOR[tone]};background:${TONE_BG[tone]}">${esc(
    label
  )}</span>`;
}

function layerBlock(name: string, l: LayerAssessment): string {
  if (l.verdict === "abstain") {
    return `<div class="layer"><div class="ln">${esc(name)}</div><div class="lv abstain">abstain</div></div>`;
  }
  const ev = l.evidence
    .slice(0, 2)
    .map((e) => `<div class="ev">“${esc(e)}”</div>`)
    .join("");
  return `<div class="layer">
    <div class="ln">${esc(name)} — <span class="lv ${l.verdict}">${esc(l.verdict)}</span></div>
    <div class="lsum">${esc(l.summary)}</div>
    <div class="ldet">${esc(l.detail)}</div>
    ${ev}
  </div>`;
}

function citationBlock(c: CitationResult): string {
  const cat = categoryOf(c);
  const color = CAT_COLOR[cat];
  const bg = CAT_BG[cat];
  const conf = Math.round(c.adjudication.confidence * 100);
  const cs = c.caseSummary;

  const summaryHtml =
    cs && cs.available
      ? `<div class="casesum">
          <div class="csh">Case summary${
            cs.court || cs.year
              ? ` — ${esc([cs.court, cs.year].filter(Boolean).join(" · "))}`
              : ""
          }</div>
          <div><b>Facts.</b> ${esc(cs.facts)}</div>
          <div><b>Issue.</b> ${esc(cs.issue)}</div>
          <div><b>Holding.</b> ${esc(cs.holding)}</div>
          <div><b>Ratio.</b> ${esc(cs.ratio)}</div>
          <div class="status">${statusBadge(
            APPEAL_LABEL[appealStatusOf(cs)],
            APPEAL_TONE[appealStatusOf(cs)]
          )}${statusBadge(
            TREATMENT_LABEL[treatmentOf(cs)],
            TREATMENT_TONE[treatmentOf(cs)]
          )}</div>
          ${cs.statusNote ? `<div class="statusnote">${esc(cs.statusNote)}</div>` : ""}
        </div>`
      : "";

  const sugg =
    c.suggestion.needsStronger && c.suggestion.suggestions.length
      ? `<div class="sugg"><div class="csh">Stronger authority</div>${c.suggestion.suggestions
          .map(
            (s) =>
              `<div><b>${esc(s.caseName)}</b> ${esc(s.citation)} ${
                s.inCorpus ? "(in repository)" : "(external)"
              } — ${esc(s.rationale)}</div>`
          )
          .join("")}</div>`
      : "";

  const panel = c.panel.opinions
    .map((o) => `<div class="op"><b>${esc(o.reviewer)}</b> (${esc(o.verdict)}) — ${esc(o.opinion)}</div>`)
    .join("");

  return `<div class="cite" style="border-left:6px solid ${color};background:${bg}">
    <div class="ch">
      <div>
        <div class="cn">${esc(c.extracted.caseName)}</div>
        <div class="csub">${esc(c.extracted.citation)}</div>
      </div>
      <div class="badge" style="color:${color};border-color:${color}">${esc(
    c.adjudication.finalVerdict
  )} · ${conf}%</div>
    </div>
    <div class="head">${esc(c.adjudication.headline)}</div>
    <div class="asserts"><b>Brief asserts:</b> ${esc(c.extracted.propositionInBrief)}</div>
    ${summaryHtml}
    <div class="layers">
      <div class="layer"><div class="ln">Existence — <span class="lv ${
        c.existence.verdict
      }">${esc(c.existence.verdict)}</span></div>${
        c.existence.headline
          ? `<div class="lsum">${esc(c.existence.headline)}</div>`
          : ""
      }<div class="ldet">${esc(c.existence.reasoning)}</div></div>
      ${layerBlock("Faithfulness", c.faithfulness)}
      ${layerBlock("Interpretation", c.interpretation)}
      ${layerBlock("Relevance & good-law", c.relevance)}
    </div>
    <div class="adj"><b>Adjudicator.</b> ${esc(c.adjudication.rationale)}</div>
    <div class="panel"><div class="csh">Reviewer panel</div>${panel}</div>
    ${sugg}
  </div>`;
}

export function renderReportHtml(review: ReviewRecord): string {
  const counts = categoryCounts(review.citations);
  const total = review.citations.length || 1;
  const boxes = CATEGORIES.map((cat) => {
    const n = counts[cat.key];
    const pct = Math.round((n / total) * 100);
    return `<div class="box" style="background:${CAT_BG[cat.key]};color:${
      CAT_COLOR[cat.key]
    }">
      <div class="bn">${n}</div>
      <div class="bl">${esc(cat.label)}</div>
      <div class="bs">${n} citation${n === 1 ? "" : "s"} (${pct}%)</div>
    </div>`;
  }).join("");

  return `<!doctype html><html><head><meta charset="utf-8">
<title>Cita report — ${esc(review.fileName)}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; color: #1a1a1a; max-width: 920px; margin: 0 auto; padding: 40px 32px; line-height: 1.55; }
  h1 { font-size: 28px; letter-spacing: -0.02em; margin: 0 0 4px; }
  .meta { color: #777; font-size: 14px; margin-bottom: 24px; }
  .boxes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 28px; }
  .box { border-radius: 12px; padding: 18px; }
  .bn { font-size: 34px; font-weight: 700; line-height: 1; }
  .bl { font-weight: 600; margin-top: 6px; font-size: 14px; }
  .bs { font-size: 12.5px; opacity: 0.85; margin-top: 2px; }
  .cite { border-radius: 12px; padding: 20px 22px; margin-bottom: 18px; }
  .ch { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  .cn { font-size: 18px; font-weight: 700; }
  .csub { color: #666; font-size: 13px; }
  .badge { border: 1.5px solid; border-radius: 999px; padding: 4px 12px; font-size: 12px; font-weight: 700; text-transform: capitalize; white-space: nowrap; background: #fff; }
  .head { margin: 12px 0; font-size: 15px; }
  .asserts { background: #fff; border-radius: 8px; padding: 10px 12px; font-size: 14px; color: #444; }
  .casesum { background: #fff; border-radius: 8px; padding: 12px 14px; margin-top: 12px; font-size: 13.5px; }
  .casesum > div { margin: 3px 0; }
  .status { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
  .stbadge { font-size: 12px; font-weight: 700; border-radius: 999px; padding: 3px 11px; }
  .statusnote { font-size: 12.5px; color: #555; margin-top: 5px; }
  .csh { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #888; font-weight: 700; margin-bottom: 6px; }
  .layers { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px; }
  .layer { background: #fff; border-radius: 8px; padding: 12px 14px; }
  .ln { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #555; }
  .lv { text-transform: capitalize; }
  .lv.pass { color: #2f8a5b; } .lv.warning { color: #b97e1a; } .lv.fail { color: #c0392b; }
  .lv.abstain { color: #6b7280; } .lv.verified_corpus, .lv.verified_external { color: #2f8a5b; }
  .lv.fabricated { color: #c0392b; } .lv.uncertain { color: #b97e1a; }
  .lsum { font-size: 13.5px; margin-top: 6px; }
  .ldet { font-size: 13px; color: #555; margin-top: 5px; }
  .ev { font-size: 12.5px; font-style: italic; color: #555; border-left: 2px solid #ddd; padding-left: 10px; margin-top: 6px; }
  .adj, .panel, .sugg { background: #fff; border-radius: 8px; padding: 12px 14px; margin-top: 12px; font-size: 13.5px; }
  .op { padding: 4px 0; border-top: 1px solid #eee; }
  @media print { body { padding: 0; } .cite { break-inside: avoid; } }
</style></head>
<body>
  <h1>${esc(review.fileName)}</h1>
  <div class="meta">${esc(review.associate)} · ${esc(
    new Date(review.createdAt).toLocaleString()
  )} · Cita citation integrity report</div>
  <div class="boxes">${boxes}</div>
  ${review.citations.map(citationBlock).join("")}
</body></html>`;
}
