"use client";

import { useState } from "react";
import { Pill } from "./Pill";
import {
  categoryOf,
  categoryCounts,
  CATEGORIES,
  type Category,
} from "@/lib/category";
import {
  APPEAL_LABEL,
  APPEAL_TONE,
  TREATMENT_LABEL,
  TREATMENT_TONE,
  appealStatusOf,
  treatmentOf,
} from "@/lib/caseStatus";
import type {
  CitationResult,
  LayerAssessment,
  CaseSummary,
  ReviewRecord,
} from "@/lib/types";

function LayerCard({ name, layer }: { name: string; layer: LayerAssessment }) {
  const abstaining = layer.verdict === "abstain";
  return (
    <div className="layer">
      <div className="layer-top">
        <span className="layer-name">{name}</span>
        <Pill verdict={layer.verdict} />
      </div>
      {/* When abstaining we leave the body blank rather than explaining.
          Otherwise show the complete one-line summary only — the deeper
          detail lives in the downloadable report. */}
      {!abstaining && <div className="layer-sum">{layer.summary}</div>}
    </div>
  );
}

function CaseSummaryPanel({ s }: { s: CaseSummary }) {
  const appeal = appealStatusOf(s);
  const treatment = treatmentOf(s);
  return (
    <div className="casesum">
      <dl>
        {(s.court || s.year) && (
          <>
            <dt>Court</dt>
            <dd>{[s.court, s.year].filter(Boolean).join(" · ") || "—"}</dd>
          </>
        )}
        <dt>Facts</dt>
        <dd>{s.facts}</dd>
        <dt>Issue</dt>
        <dd>{s.issue}</dd>
        <dt>Holding</dt>
        <dd>{s.holding}</dd>
        <dt>Ratio</dt>
        <dd>{s.ratio}</dd>
        <dt>Status</dt>
        <dd>
          <div className="status-row">
            <span className={`status-badge tone-${APPEAL_TONE[appeal]}`}>
              {APPEAL_LABEL[appeal]}
            </span>
            <span className={`status-badge tone-${TREATMENT_TONE[treatment]}`}>
              {TREATMENT_LABEL[treatment]}
            </span>
          </div>
          {s.statusNote && <div className="status-note">{s.statusNote}</div>}
        </dd>
      </dl>
    </div>
  );
}

// Cita's structured verdict: what the brief asserts, the four verification
// layers, and the adjudicator's reasoning behind the final verdict.
function AnalysisPanel({ c }: { c: CitationResult }) {
  return (
    <div className="casesum">
      <div className="cite-prop" style={{ marginTop: 0, borderLeftColor: "var(--line)" }}>
        <b style={{ fontWeight: 600 }}>Brief asserts:</b>{" "}
        {c.extracted.propositionInBrief}
      </div>

      <div className="layers">
        <div className="layer">
          <div className="layer-top">
            <span className="layer-name">Existence</span>
            <Pill verdict={c.existence.verdict} />
          </div>
          <div className="layer-sum" style={{ marginTop: 8 }}>
            {c.existence.headline ?? c.existence.reasoning}
          </div>
        </div>
        <LayerCard name="Faithfulness" layer={c.faithfulness} />
        <LayerCard name="Interpretation" layer={c.interpretation} />
        <LayerCard name="Relevance & good-law" layer={c.relevance} />
      </div>

      <div className="subsec">
        <h4>Adjudicator</h4>
        <div className="layer-detail">{c.adjudication.rationale}</div>
      </div>
    </div>
  );
}

// The independent reviewer opinions behind the adjudication, plus any
// recommended stronger authorities.
function PanelPanel({ c }: { c: CitationResult }) {
  return (
    <div className="casesum">
      <div className="subsec" style={{ marginTop: 0 }}>
        <h4>Reviewer panel</h4>
        {c.panel.opinions.map((o, i) => (
          <div className="opinion" key={i}>
            <b>{o.reviewer}</b> · <Pill verdict={o.verdict} /> — {o.opinion}
          </div>
        ))}
      </div>

      {c.suggestion.needsStronger && c.suggestion.suggestions.length > 0 && (
        <div className="subsec">
          <h4>Stronger authority</h4>
          {c.suggestion.suggestions.map((s, i) => (
            <div className="suggestion" key={i}>
              <b>{s.caseName}</b> {s.citation}{" "}
              <span
                className={`pill ${s.inCorpus ? "pass" : "abstain"}`}
                style={{ marginLeft: 6 }}
              >
                <span className="pdot" />
                {s.inCorpus ? "in repository" : "external"}
              </span>
              <div className="layer-detail" style={{ marginTop: 4 }}>
                {s.rationale}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type Section = "summary" | "analysis" | "panel";

function CitationCard({ c }: { c: CitationResult }) {
  const [open, setOpen] = useState<Section | null>(null);
  const conf = Math.round(c.adjudication.confidence * 100);
  const hasSummary = !!c.caseSummary && c.caseSummary.available;
  const toggle = (s: Section) => setOpen((cur) => (cur === s ? null : s));

  return (
    <div className="cite">
      <div className="cite-head">
        <div>
          <div className="cite-name">{c.extracted.caseName}</div>
          <div className="cite-sub">
            {c.extracted.citation}
            {c.corpusMatch
              ? ` · matched ${c.corpusMatch.fileName} (${Math.round(
                  c.corpusMatch.score * 100
                )}%)`
              : " · no corpus match"}
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <Pill verdict={c.adjudication.finalVerdict} />
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginTop: 10,
              justifyContent: "flex-end",
            }}
          >
            <span className="muted" style={{ fontSize: 12 }}>
              {conf}% confident
            </span>
            <span className="confbar">
              <div style={{ width: `${conf}%` }} />
            </span>
          </div>
        </div>
      </div>

      <div className="cite-headline">{c.adjudication.headline}</div>

      <div className="detail-tabs">
        {hasSummary && (
          <button
            className={`detail-tab ${open === "summary" ? "active" : ""}`}
            onClick={() => toggle("summary")}
          >
            Case summary
          </button>
        )}
        <button
          className={`detail-tab ${open === "analysis" ? "active" : ""}`}
          onClick={() => toggle("analysis")}
        >
          Citation analysis
        </button>
        <button
          className={`detail-tab ${open === "panel" ? "active" : ""}`}
          onClick={() => toggle("panel")}
        >
          Reviewer panel
        </button>
      </div>

      {open === "summary" && hasSummary && (
        <CaseSummaryPanel s={c.caseSummary!} />
      )}
      {open === "analysis" && <AnalysisPanel c={c} />}
      {open === "panel" && <PanelPanel c={c} />}
    </div>
  );
}

export function ReviewCitations({ review }: { review: ReviewRecord }) {
  const [filter, setFilter] = useState<Category | "all">("all");
  const counts = categoryCounts(review.citations);
  const total = review.citations.length || 1;

  const pct = (n: number) => Math.round((n / total) * 100);

  const visible = review.citations.filter(
    (c) => filter === "all" || categoryOf(c) === filter
  );

  return (
    <>
      <div className="stats" style={{ marginTop: 28 }}>
        {CATEGORIES.map((cat) => {
          const n = counts[cat.key];
          return (
            <div
              className={`stat ${cat.cls} tint-${cat.cls}`}
              key={cat.key}
            >
              <div className="n">{n}</div>
              <div className="lbl">{cat.label}</div>
              <div className="sub">
                {n} citation{n === 1 ? "" : "s"} ({pct(n)}%)
              </div>
            </div>
          );
        })}
      </div>

      <div className="downloads">
        <a className="btn ghost" href={`/api/report/${review.id}`} target="_blank" rel="noreferrer">
          Download report
        </a>
        <a className="btn ghost" href={`/api/docx/${review.id}`}>
          Download marked-up Word doc
        </a>
      </div>

      <div className="section-title">Citations — in document order</div>
      <div className="chips" style={{ marginBottom: 18 }}>
        <button
          className={`chip ${filter === "all" ? "active" : ""}`}
          onClick={() => setFilter("all")}
        >
          Document order<span className="cnt">{review.citations.length}</span>
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            className={`chip ${filter === cat.key ? "active" : ""}`}
            onClick={() => setFilter(cat.key)}
          >
            {cat.label}
            <span className="cnt">{counts[cat.key]}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="muted">No citations in this category.</div>
      ) : (
        visible.map((c) => <CitationCard key={c.extracted.id} c={c} />)
      )}
    </>
  );
}
