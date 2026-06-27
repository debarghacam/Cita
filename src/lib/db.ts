import Database from "better-sqlite3";
import path from "node:path";
import { mkdirSync } from "node:fs";
import type { ReviewRecord, CitationResult } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, "cita.db");

let _db: Database.Database | null = null;

function db(): Database.Database {
  if (_db) return _db;
  _db = new Database(DB_PATH);
  _db.pragma("journal_mode = WAL");
  _db.exec(`
    CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      file_name TEXT NOT NULL,
      associate TEXT NOT NULL,
      created_at TEXT NOT NULL,
      total INTEGER, pass INTEGER, warning INTEGER, fail INTEGER, abstain INTEGER,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS citations (
      review_id TEXT NOT NULL,
      associate TEXT NOT NULL,
      created_at TEXT NOT NULL,
      case_name TEXT,
      citation TEXT,
      domain TEXT,
      existence TEXT,
      faithfulness TEXT,
      interpretation TEXT,
      relevance TEXT,
      final_verdict TEXT,
      confidence REAL,
      FOREIGN KEY(review_id) REFERENCES reviews(id)
    );
  `);
  return _db;
}

export function saveReview(rec: ReviewRecord): void {
  const d = db();
  const insReview = d.prepare(`
    INSERT OR REPLACE INTO reviews
    (id, file_name, associate, created_at, total, pass, warning, fail, abstain, payload)
    VALUES (@id,@file_name,@associate,@created_at,@total,@pass,@warning,@fail,@abstain,@payload)
  `);
  const insCite = d.prepare(`
    INSERT INTO citations
    (review_id, associate, created_at, case_name, citation, domain, existence,
     faithfulness, interpretation, relevance, final_verdict, confidence)
    VALUES (@review_id,@associate,@created_at,@case_name,@citation,@domain,@existence,
     @faithfulness,@interpretation,@relevance,@final_verdict,@confidence)
  `);
  const tx = d.transaction(() => {
    d.prepare(`DELETE FROM citations WHERE review_id = ?`).run(rec.id);
    insReview.run({
      id: rec.id,
      file_name: rec.fileName,
      associate: rec.associate,
      created_at: rec.createdAt,
      total: rec.summary.total,
      pass: rec.summary.pass,
      warning: rec.summary.warning,
      fail: rec.summary.fail,
      abstain: rec.summary.abstain,
      payload: JSON.stringify(rec),
    });
    for (const c of rec.citations) {
      insCite.run({
        review_id: rec.id,
        associate: rec.associate,
        created_at: rec.createdAt,
        case_name: c.extracted.caseName,
        citation: c.extracted.citation,
        domain: c.extracted.domain,
        existence: c.existence.verdict,
        faithfulness: c.faithfulness.verdict,
        interpretation: c.interpretation.verdict,
        relevance: c.relevance.verdict,
        final_verdict: c.adjudication.finalVerdict,
        confidence: c.adjudication.confidence,
      });
    }
  });
  tx();
}

export function getReview(id: string): ReviewRecord | null {
  const row = db()
    .prepare(`SELECT payload FROM reviews WHERE id = ?`)
    .get(id) as { payload: string } | undefined;
  return row ? (JSON.parse(row.payload) as ReviewRecord) : null;
}

export interface ReviewSummaryRow {
  id: string;
  fileName: string;
  associate: string;
  createdAt: string;
  total: number;
  pass: number;
  warning: number;
  fail: number;
  abstain: number;
}

export function listReviews(): ReviewSummaryRow[] {
  const rows = db()
    .prepare(
      `SELECT id, file_name as fileName, associate, created_at as createdAt,
       total, pass, warning, fail, abstain
       FROM reviews ORDER BY created_at DESC`
    )
    .all() as ReviewSummaryRow[];
  return rows;
}

export interface Analytics {
  totals: { reviews: number; citations: number; fabricated: number };
  byVerdict: Record<string, number>;
  byAssociate: {
    associate: string;
    total: number;
    fail: number;
    warning: number;
    pass: number;
    avgConfidence: number;
  }[];
  byDomain: {
    domain: string;
    total: number;
    fail: number;
    warning: number;
    pass: number;
  }[];
}

export function getAnalytics(): Analytics {
  const d = db();
  const reviews = (
    d.prepare(`SELECT COUNT(*) n FROM reviews`).get() as { n: number }
  ).n;
  const citations = (
    d.prepare(`SELECT COUNT(*) n FROM citations`).get() as { n: number }
  ).n;
  const fabricated = (
    d
      .prepare(`SELECT COUNT(*) n FROM citations WHERE existence = 'fabricated'`)
      .get() as { n: number }
  ).n;

  const verdictRows = d
    .prepare(
      `SELECT final_verdict v, COUNT(*) n FROM citations GROUP BY final_verdict`
    )
    .all() as { v: string; n: number }[];
  const byVerdict: Record<string, number> = {};
  for (const r of verdictRows) byVerdict[r.v] = r.n;

  const byAssociate = d
    .prepare(
      `SELECT associate,
        COUNT(*) total,
        SUM(final_verdict='fail') fail,
        SUM(final_verdict='warning') warning,
        SUM(final_verdict='pass') pass,
        AVG(confidence) avgConfidence
       FROM citations GROUP BY associate ORDER BY fail DESC, total DESC`
    )
    .all() as Analytics["byAssociate"];

  const byDomain = d
    .prepare(
      `SELECT domain,
        COUNT(*) total,
        SUM(final_verdict='fail') fail,
        SUM(final_verdict='warning') warning,
        SUM(final_verdict='pass') pass
       FROM citations GROUP BY domain ORDER BY fail DESC, total DESC`
    )
    .all() as Analytics["byDomain"];

  return {
    totals: { reviews, citations, fabricated },
    byVerdict,
    byAssociate,
    byDomain,
  };
}
