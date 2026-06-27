import { getReview } from "@/lib/db";
import { ReviewCitations } from "@/components/ReviewCitations";
import { notFound } from "next/navigation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default async function ReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const review = getReview(id);
  if (!review) notFound();

  return (
    <main className="container" style={{ paddingTop: 40 }}>
      <div style={{ marginBottom: 8 }}>
        <a href="/" className="muted">
          ← New review
        </a>
      </div>
      <h1 style={{ fontSize: 32, letterSpacing: "-0.03em", margin: "8px 0 4px" }}>
        {review.fileName}
      </h1>
      <div className="muted">
        {review.associate} · {new Date(review.createdAt).toLocaleString()}
      </div>

      <ReviewCitations review={review} />
    </main>
  );
}
