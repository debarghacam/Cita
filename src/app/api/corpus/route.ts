import { NextResponse } from "next/server";
import { buildCorpusIndex } from "@/lib/corpus";

export const runtime = "nodejs";

// GET /api/corpus?dir=...  → index the connected folder and report what's found.
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const dir = searchParams.get("dir") || process.env.CITA_CORPUS_DIR || "";
  if (!dir) {
    return NextResponse.json(
      { error: "No folder connected. Provide ?dir= or set CITA_CORPUS_DIR." },
      { status: 400 }
    );
  }
  try {
    const index = await buildCorpusIndex(dir);
    return NextResponse.json({
      dir: index.dir,
      count: index.entries.length,
      cases: index.entries.map((e) => ({
        caseName: e.caseName,
        neutralCitation: e.neutralCitation,
        fileName: e.fileName,
      })),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to read folder" },
      { status: 500 }
    );
  }
}
