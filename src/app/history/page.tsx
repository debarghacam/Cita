import { listReviews } from "@/lib/db";
import { Pill } from "@/components/Pill";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export default function History() {
  const reviews = listReviews();

  return (
    <main className="container" style={{ paddingTop: 40 }}>
      <h1 style={{ fontSize: 32, letterSpacing: "-0.03em" }}>History</h1>
      <div className="muted" style={{ marginTop: 4 }}>
        Every brief you&apos;ve reviewed. Open one to see the full report or
        download it.
      </div>

      {reviews.length === 0 ? (
        <p className="muted" style={{ marginTop: 28 }}>
          No reviews yet.{" "}
          <a href="/" style={{ textDecoration: "underline" }}>
            Run your first review →
          </a>
        </p>
      ) : (
        <div className="card" style={{ padding: 0, marginTop: 28 }}>
          <table className="reviews">
            <thead>
              <tr>
                <th>Brief</th>
                <th>Associate</th>
                <th>When</th>
                <th>Result</th>
                <th style={{ width: 220 }}>Download</th>
              </tr>
            </thead>
            <tbody>
              {reviews.map((r) => (
                <tr key={r.id}>
                  <td>
                    <a href={`/review/${r.id}`} style={{ fontWeight: 600 }}>
                      {r.fileName}
                    </a>
                  </td>
                  <td>{r.associate}</td>
                  <td className="muted">
                    {new Date(r.createdAt).toLocaleString()}
                  </td>
                  <td>
                    <span style={{ display: "inline-flex", gap: 6 }}>
                      {r.fail > 0 && <Pill verdict="fail" />}
                      {r.warning > 0 && <Pill verdict="warning" />}
                      {r.pass > 0 && <Pill verdict="pass" />}
                    </span>
                  </td>
                  <td>
                    <span style={{ display: "inline-flex", gap: 10 }}>
                      <a
                        href={`/api/report/${r.id}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ textDecoration: "underline", fontSize: 13 }}
                      >
                        Report
                      </a>
                      <a
                        href={`/api/docx/${r.id}`}
                        style={{ textDecoration: "underline", fontSize: 13 }}
                      >
                        Word doc
                      </a>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
