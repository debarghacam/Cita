import { NextResponse } from "next/server";
import { extractPdfFromBuffer } from "@/lib/pdf";
import { runReview } from "@/lib/pipeline/run";
import { saveReview } from "@/lib/db";
import { saveOriginalDocx } from "@/lib/export/originalStore";
import type { InputKind } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 800;

// POST /api/review  (multipart form-data)
//   file: the brief PDF  (or)  text: raw brief text
//   associate: associate name
//   dir: corpus folder (optional; falls back to CITA_CORPUS_DIR)
export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const associate = (form.get("associate") as string) || "Unknown associate";
    const dir =
      (form.get("dir") as string) || process.env.CITA_CORPUS_DIR || "";
    if (!dir) {
      return NextResponse.json(
        { error: "No corpus folder connected. Set CITA_CORPUS_DIR or pass dir." },
        { status: 400 }
      );
    }

    let briefText = "";
    let fileName = "pasted-brief.txt";
    let inputKind: InputKind = "pasted";
    let originalDocx: Uint8Array | null = null;
    const file = form.get("file");
    if (file && file instanceof File) {
      fileName = file.name;
      const lower = file.name.toLowerCase();
      const buf = new Uint8Array(await file.arrayBuffer());
      if (lower.endsWith(".pdf")) {
        inputKind = "pdf";
        const { text, isScanned } = await extractPdfFromBuffer(buf);
        if (isScanned || text.trim().length < 200) {
          return NextResponse.json(
            {
              error:
                "Could not extract text from this PDF (it may be image-scanned). Paste the brief text instead.",
            },
            { status: 422 }
          );
        }
        briefText = text;
      } else if (lower.endsWith(".docx")) {
        inputKind = "docx";
        originalDocx = buf;
        const mammoth = (await import("mammoth")).default;
        const { value } = await mammoth.extractRawText({
          buffer: Buffer.from(buf),
        });
        briefText = value;
      } else {
        inputKind = "txt";
        briefText = new TextDecoder().decode(buf);
      }
    } else {
      inputKind = "pasted";
      briefText = (form.get("text") as string) || "";
    }

    if (briefText.trim().length < 100) {
      return NextResponse.json(
        { error: "Brief text is empty or too short to analyse." },
        { status: 422 }
      );
    }

    const record = await runReview({
      briefText,
      fileName,
      associate,
      corpusDir: dir,
      inputKind,
    });
    saveReview(record);
    if (originalDocx) saveOriginalDocx(record.id, originalDocx);
    return NextResponse.json({ id: record.id, summary: record.summary });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Review failed" },
      { status: 500 }
    );
  }
}
