import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  InsertedTextRun,
  DeletedTextRun,
  CommentRangeStart,
  CommentRangeEnd,
  CommentReference,
} from "docx";
import type { ReviewRecord } from "../types";
import { proposeEdits, type TrackedEdit } from "./editPlan";
import { commentItemsFor } from "./comments";

const AUTHOR = "Cita";

interface CommentDef {
  id: number;
  anchors: string[]; // candidate substrings to attach to (first that matches wins)
  text: string;
}

// Build one margin comment per problematic citation (correct ones are ignored).
function buildComments(review: ReviewRecord): CommentDef[] {
  return commentItemsFor(review).map((item, i) => ({ id: i + 1, ...item }));
}

interface LineMatch {
  pos: number;
  len: number;
  kind: "edit" | "comment";
  edit?: TrackedEdit;
  comment?: CommentDef;
  anchorText?: string; // the specific anchor string matched (for comments)
}

// Convert a single line of text into docx runs, applying any tracked edits and
// comment anchors that fall within it (non-overlapping, left-to-right).
function buildLineChildren(
  line: string,
  edits: TrackedEdit[],
  comments: CommentDef[],
  usedComments: Set<number>,
  ids: { next: number }
): (TextRun | InsertedTextRun | DeletedTextRun | CommentRangeStart | CommentRangeEnd | CommentReference)[] {
  const matches: LineMatch[] = [];
  for (const e of edits) {
    const pos = line.indexOf(e.find);
    if (pos >= 0) matches.push({ pos, len: e.find.length, kind: "edit", edit: e });
  }
  for (const cm of comments) {
    if (usedComments.has(cm.id)) continue;
    for (const anchor of cm.anchors) {
      const pos = line.indexOf(anchor);
      if (pos >= 0) {
        matches.push({
          pos,
          len: anchor.length,
          kind: "comment",
          comment: cm,
          anchorText: anchor,
        });
        break;
      }
    }
  }

  matches.sort((a, b) => a.pos - b.pos);

  // Drop overlaps (keep the earliest).
  const kept: LineMatch[] = [];
  let guard = -1;
  for (const m of matches) {
    if (m.pos >= guard) {
      kept.push(m);
      guard = m.pos + m.len;
    }
  }

  const children: (
    | TextRun
    | InsertedTextRun
    | DeletedTextRun
    | CommentRangeStart
    | CommentRangeEnd
    | CommentReference
  )[] = [];
  let cursor = 0;
  for (const m of kept) {
    if (m.pos > cursor) {
      children.push(new TextRun(line.slice(cursor, m.pos)));
    }
    if (m.kind === "edit" && m.edit) {
      children.push(
        new DeletedTextRun({
          text: m.edit.find,
          id: ids.next++,
          author: AUTHOR,
          date: new Date().toISOString(),
        })
      );
      children.push(
        new InsertedTextRun({
          text: m.edit.replace,
          id: ids.next++,
          author: AUTHOR,
          date: new Date().toISOString(),
        })
      );
    } else if (m.kind === "comment" && m.comment) {
      usedComments.add(m.comment.id);
      children.push(new CommentRangeStart(m.comment.id));
      children.push(new TextRun(m.anchorText ?? m.comment.anchors[0]));
      children.push(new CommentRangeEnd(m.comment.id));
      children.push(new CommentReference(m.comment.id));
    }
    cursor = m.pos + m.len;
  }
  if (cursor < line.length) children.push(new TextRun(line.slice(cursor)));
  if (children.length === 0) children.push(new TextRun(""));
  return children;
}

export function docxFileName(review: ReviewRecord): string {
  const name = review.fileName;
  if (review.inputKind === "docx") {
    return name.toLowerCase().endsWith(".docx") ? `v2_${name}` : `v2_${name}.docx`;
  }
  if (review.inputKind === "pdf") {
    const base = name.replace(/\.pdf$/i, "");
    return `v2_${base}.docx`;
  }
  // pasted / txt → fresh formatted doc
  const base = name.replace(/\.(txt)$/i, "") || "brief";
  return `cita-markup-${base}.docx`;
}

// Brief text arrives hard-wrapped (newline mid-sentence). Reflow into logical
// paragraphs so case names that span wrapped lines become contiguous (needed
// for comment anchoring and tracked-change matching), and the Word output reads
// as real paragraphs rather than hard-wrapped lines.
function reflowParagraphs(raw: string): string[] {
  return (raw ?? "")
    .replace(/\r\n/g, "\n")
    .split(/\n[ \t]*\n/) // blank line separates paragraphs
    .map((block) => block.replace(/\s*\n\s*/g, " ").trim())
    .filter((p) => p.length > 0);
}

export async function buildReviewDocx(review: ReviewRecord): Promise<Buffer> {
  const paragraphs = reflowParagraphs(review.briefText ?? "");
  const flowedText = paragraphs.join("\n\n");

  const edits = await proposeEdits(review, flowedText);
  const comments = buildComments(review);
  const usedComments = new Set<number>();
  const ids = { next: 1000 }; // tracked-change run ids, kept apart from comment ids

  const lines = paragraphs;
  const bodyParas: Paragraph[] = [];

  // Title block for freshly-generated docs.
  if (review.inputKind === "pasted" || review.inputKind === "txt") {
    bodyParas.push(
      new Paragraph({
        children: [
          new TextRun({ text: `Cita citation review — ${review.fileName}`, bold: true }),
        ],
      })
    );
    bodyParas.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Associate: ${review.associate} · ${new Date(
              review.createdAt
            ).toLocaleString()}`,
            italics: true,
          }),
        ],
      })
    );
    bodyParas.push(new Paragraph({ children: [new TextRun("")] }));
  }

  for (const line of lines) {
    bodyParas.push(
      new Paragraph({
        children: buildLineChildren(line, edits, comments, usedComments, ids),
      })
    );
  }

  const doc = new Document({
    creator: AUTHOR,
    title: `Cita review — ${review.fileName}`,
    comments: {
      children: comments.map((c) => ({
        id: c.id,
        author: AUTHOR,
        date: new Date(),
        children: [new Paragraph({ children: [new TextRun(c.text)] })],
      })),
    },
    sections: [{ children: bodyParas }],
  });

  return Packer.toBuffer(doc);
}
