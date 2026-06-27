import { getReview } from "@/lib/db";
import { renderReportHtml } from "@/lib/export/report";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const review = getReview(id);
  if (!review) {
    return new Response("Review not found", { status: 404 });
  }
  const html = renderReportHtml(review);
  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
