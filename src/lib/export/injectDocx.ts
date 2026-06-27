import JSZip from "jszip";
import type { ReviewRecord } from "../types";
import { proposeEdits, type TrackedEdit } from "./editPlan";
import { commentItemsFor } from "./comments";

const AUTHOR = "Cita";
const INITIALS = "CT";

// XML-escape a plain string for insertion into a w:t / w:delText / attribute.
function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Pull the <w:rPr>...</w:rPr> block out of a single run's opening, so inserted /
// deleted / split runs keep the original character formatting (italics, bold…).
function extractRpr(runXml: string): string {
  const m = runXml.match(/<w:rPr>[\s\S]*?<\/w:rPr>/);
  return m ? m[0] : "";
}

interface Comment {
  id: number;
  anchors: string[];
  text: string;
}

// Locate the <w:r> element that fully contains the character offset `at` inside
// document.xml. Returns the [start,end) span of that run element, or null.
function findEnclosingRun(
  xml: string,
  at: number
): { start: number; end: number; xml: string } | null {
  // Nearest run-open at or before `at`.
  const openRe = /<w:r(?:>| [^>]*>)/g;
  let openMatch: RegExpExecArray | null;
  let runStart = -1;
  while ((openMatch = openRe.exec(xml)) !== null) {
    if (openMatch.index > at) break;
    runStart = openMatch.index;
  }
  if (runStart < 0) return null;
  const closeIdx = xml.indexOf("</w:r>", at);
  if (closeIdx < 0) return null;
  const end = closeIdx + "</w:r>".length;
  // Ensure no run boundary sits between runStart and `at` (anchor must be in this run).
  const between = xml.slice(runStart + 5, at);
  if (between.includes("</w:r>")) return null;
  return { start: runStart, end, xml: xml.slice(runStart, end) };
}

interface Insertion {
  pos: number; // character offset in document.xml where text to insert goes
  text: string; // raw XML to splice in
}

// Build the comment-reference run that carries the little numbered marker.
function commentRefRun(id: number): string {
  return `<w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:commentReference w:id="${id}"/></w:r>`;
}

// word/comments.xml body for one comment (supports \n\n paragraphs).
function commentXml(c: Comment): string {
  const paras = c.text.split(/\n\n+/).filter((p) => p.length > 0);
  const body = paras
    .map((p, i) => {
      const ref =
        i === 0
          ? `<w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:annotationRef/></w:r>`
          : "";
      return `<w:p><w:pPr><w:pStyle w:val="CommentText"/></w:pPr>${ref}<w:r><w:t xml:space="preserve">${esc(
        p
      )}</w:t></w:r></w:p>`;
    })
    .join("");
  return `<w:comment w:id="${c.id}" w:author="${esc(
    AUTHOR
  )}" w:date="${new Date().toISOString()}" w:initials="${INITIALS}">${body}</w:comment>`;
}

// Replace a single original run (`runXml`, an exact substring of document.xml)
// with before/del/ins/after runs implementing one tracked change. Returns null
// if the find text isn't inside this run's visible text.
function trackedChangeRun(
  runXml: string,
  edit: TrackedEdit,
  delId: number,
  insId: number
): string | null {
  // Operate on the text node only.
  const tMatch = runXml.match(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/);
  if (!tMatch) return null;
  const raw = tMatch[1];
  // Compare against an unescaped view of the text for matching.
  const unesc = raw
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
  const idx = unesc.indexOf(edit.find);
  if (idx < 0) return null;
  const rpr = extractRpr(runXml);
  const before = unesc.slice(0, idx);
  const after = unesc.slice(idx + edit.find.length);
  const date = new Date().toISOString();

  const beforeRun = before
    ? `<w:r>${rpr}<w:t xml:space="preserve">${esc(before)}</w:t></w:r>`
    : "";
  const afterRun = after
    ? `<w:r>${rpr}<w:t xml:space="preserve">${esc(after)}</w:t></w:r>`
    : "";
  const delRun = `<w:del w:id="${delId}" w:author="${esc(
    AUTHOR
  )}" w:date="${date}"><w:r>${rpr}<w:delText xml:space="preserve">${esc(
    edit.find
  )}</w:delText></w:r></w:del>`;
  const insRun = `<w:ins w:id="${insId}" w:author="${esc(
    AUTHOR
  )}" w:date="${date}"><w:r>${rpr}<w:t xml:space="preserve">${esc(
    edit.replace
  )}</w:t></w:r></w:ins>`;

  return `${beforeRun}${delRun}${insRun}${afterRun}`;
}

// Inject comments + tracked changes into the original document.xml, preserving
// every other byte (styles, numbering, headers, etc.).
function rewriteDocumentXml(
  documentXml: string,
  comments: Comment[],
  edits: TrackedEdit[]
): { xml: string; usedComments: Set<number> } {
  let xml = documentXml;
  const usedComments = new Set<number>();

  // --- 1. Tracked changes (do these first; they replace whole run elements). ---
  let editIdSeq = 2000;
  for (const e of edits) {
    const escFind = esc(e.find);
    const at = xml.indexOf(escFind);
    if (at < 0) continue;
    const run = findEnclosingRun(xml, at);
    if (!run) continue;
    const replacement = trackedChangeRun(run.xml, e, editIdSeq++, editIdSeq++);
    if (!replacement) continue;
    xml = xml.slice(0, run.start) + replacement + xml.slice(run.end);
  }

  // --- 2. Comment range markers (insert without disturbing run text). ---
  // Collect insertions, then apply from the end so offsets stay valid.
  const insertions: Insertion[] = [];
  for (const c of comments) {
    let placed = false;
    for (const anchor of c.anchors) {
      const escAnchor = esc(anchor);
      const at = xml.indexOf(escAnchor);
      if (at < 0) continue;
      const run = findEnclosingRun(xml, at);
      if (!run) continue;
      // Start marker just before the enclosing run; end marker + reference just after.
      insertions.push({
        pos: run.start,
        text: `<w:commentRangeStart w:id="${c.id}"/>`,
      });
      insertions.push({
        pos: run.end,
        text: `<w:commentRangeEnd w:id="${c.id}"/>${commentRefRun(c.id)}`,
      });
      usedComments.add(c.id);
      placed = true;
      break;
    }
    if (!placed) {
      // leave comment unanchored; it will still exist in comments.xml but
      // without a range. Skip to avoid invalid XML — only add if anchored.
    }
  }
  insertions.sort((a, b) => b.pos - a.pos); // apply right-to-left
  for (const ins of insertions) {
    xml = xml.slice(0, ins.pos) + ins.text + xml.slice(ins.pos);
  }

  return { xml, usedComments };
}

// Patch [Content_Types].xml to declare the comments part.
function patchContentTypes(xml: string): string {
  if (xml.includes("/word/comments.xml")) return xml;
  const override = `<Override PartName="/word/comments.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml"/>`;
  return xml.replace("</Types>", `${override}</Types>`);
}

// Patch word/_rels/document.xml.rels to relate the comments part.
function patchRels(xml: string): string {
  if (xml.includes("comments.xml")) return xml;
  // Pick a fresh rId.
  const ids = [...xml.matchAll(/Id="rId(\d+)"/g)].map((m) => Number(m[1]));
  const nextId = (ids.length ? Math.max(...ids) : 0) + 1;
  const rel = `<Relationship Id="rId${nextId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="comments.xml"/>`;
  return xml.replace("</Relationships>", `${rel}</Relationships>`);
}

function buildCommentsXml(comments: Comment[]): string {
  const body = comments.map(commentXml).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:comments xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${body}</w:comments>`;
}

// Given the original .docx bytes + the review, return a new .docx with comments
// and tracked changes injected while preserving the original formatting.
export async function injectReviewIntoDocx(
  original: Buffer,
  review: ReviewRecord
): Promise<Buffer> {
  const zip = await JSZip.loadAsync(original);
  const docFile = zip.file("word/document.xml");
  if (!docFile) {
    // Not a normal docx; caller should fall back to rebuild.
    throw new Error("document.xml not found in docx");
  }
  const documentXml = await docFile.async("string");

  const comments: Comment[] = commentItemsFor(review).map((item, i) => ({
    id: i + 1,
    ...item,
  }));
  const edits = await proposeEdits(review, review.briefText ?? "");

  const { xml, usedComments } = rewriteDocumentXml(
    documentXml,
    comments,
    edits
  );
  const keptComments = comments.filter((c) => usedComments.has(c.id));

  zip.file("word/document.xml", xml);

  if (keptComments.length > 0) {
    zip.file("word/comments.xml", buildCommentsXml(keptComments));

    const ctFile = zip.file("[Content_Types].xml");
    if (ctFile) {
      zip.file("[Content_Types].xml", patchContentTypes(await ctFile.async("string")));
    }
    const relsFile = zip.file("word/_rels/document.xml.rels");
    if (relsFile) {
      zip.file(
        "word/_rels/document.xml.rels",
        patchRels(await relsFile.async("string"))
      );
    }
  }

  return zip.generateAsync({ type: "nodebuffer" });
}
