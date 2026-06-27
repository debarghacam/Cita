import { getReview } from "@/lib/db";
import { buildReviewDocx, docxFileName } from "@/lib/export/docx";
import { readOriginalDocx } from "@/lib/export/originalStore";
import { injectReviewIntoDocx } from "@/lib/export/injectDocx";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const review = getReview(id);
  if (!review) {
    return new Response("Review not found", { status: 404 });
  }
  // When the input was a .docx, inject markup into the ORIGINAL file so the
  // partner's formatting (styles, numbering, headers) is preserved. Fall back
  // to the rebuilt document if the original isn't available or injection fails.
  let buf: Buffer;
  const original = review.inputKind === "docx" ? readOriginalDocx(id) : null;
  if (original) {
    try {
      buf = await injectReviewIntoDocx(original, review);
    } catch {
      buf = await buildReviewDocx(review);
    }
  } else {
    buf = await buildReviewDocx(review);
  }
  const fileName = docxFileName(review);
  return new Response(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
