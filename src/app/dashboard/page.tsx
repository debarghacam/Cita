import { getAnalytics, listReviews } from "@/lib/db";
import { Pill } from "@/components/Pill";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function VerdictBar({
  pass,
  warning,
  fail,
  abstain,
}: {
  pass: number;
  warning: number;
  fail: number;
  abstain: number;
}) {
  const total = pass + warning + fail + abstain || 1;
  const segs = [
    { cls: "pass", n: pass },
    { cls: "warning", n: warning },
    { cls: "fail", n: fail },
    { cls: "abstain", n: abstain },
  ].filter((x) => x.n > 0);
  return (
    <div className="bar">
      {segs.map((sg) => (
        <div
          key={sg.cls}
          className={`seg ${sg.cls}`}
          style={{ width: `${(sg.n / total) * 100}%` }}
        >
          {sg.n}
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const a = getAnalytics();
  const reviews = listReviews();

  if (a.totals.reviews === 0) {
    return (
      <main className="container" style={{ paddingTop: 60 }}>
        <h1 style={{ fontSize: 32, letterSpacing: "-0.03em" }}>Dashboard</h1>
        <p className="muted" style={{ marginTop: 12 }}>
          No reviews yet. <a href="/" style={{ textDecoration: "underline" }}>Run your first review →</a>
        </p>
      </main>
    );
  }

  const topStats = [
    { k: "Reviews", n: a.totals.reviews, cls: "" },
    { k: "Citations checked", n: a.totals.citations, cls: "" },
    { k: "Fabricated", n: a.totals.fabricated, cls: "fail" },
    { k: "Failed", n: a.byVerdict.fail ?? 0, cls: "fail" },
    { k: "Passed", n: a.byVerdict.pass ?? 0, cls: "pass" },
  ];

  return (
    <main className="container" style={{ paddingTop: 40 }}>
      <h1 style={{ fontSize: 32, letterSpacing: "-0.03em" }}>Dashboard</h1>
      <div className="muted" style={{ marginTop: 4 }}>
        Citation integrity across all reviewed briefs.
      </div>

      <div className="stats" style={{ marginTop: 28 }}>
        {topStats.map((st) => (
          <div className={`stat ${st.cls}`} key={st.k}>
            <div className="n">{st.n}</div>
            <div className="k">{st.k}</div>
          </div>
        ))}
      </div>

      <div className="section-title">By associate</div>
      <div className="card" style={{ padding: 0 }}>
        <table className="reviews">
          <thead>
            <tr>
              <th>Associate</th>
              <th>Citations</th>
              <th style={{ width: 260 }}>Breakdown</th>
              <th>Avg confidence</th>
            </tr>
          </thead>
          <tbody>
            {a.byAssociate.map((r) => (
              <tr key={r.associate}>
                <td style={{ fontWeight: 600 }}>{r.associate}</td>
                <td>{r.total}</td>
                <td>
                  <VerdictBar
                    pass={Number(r.pass)}
                    warning={Number(r.warning)}
                    fail={Number(r.fail)}
                    abstain={r.total - Number(r.pass) - Number(r.warning) - Number(r.fail)}
                  />
                </td>
                <td>{Math.round((r.avgConfidence ?? 0) * 100)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="section-title">By legal domain</div>
      <div className="card" style={{ padding: 0 }}>
        <table className="reviews">
          <thead>
            <tr>
              <th>Domain</th>
              <th>Citations</th>
              <th style={{ width: 260 }}>Breakdown</th>
            </tr>
          </thead>
          <tbody>
            {a.byDomain.map((r) => (
              <tr key={r.domain}>
                <td style={{ fontWeight: 600 }}>{r.domain}</td>
                <td>{r.total}</td>
                <td>
                  <VerdictBar
                    pass={Number(r.pass)}
                    warning={Number(r.warning)}
                    fail={Number(r.fail)}
                    abstain={r.total - Number(r.pass) - Number(r.warning) - Number(r.fail)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="section-title">Recent reviews</div>
      <div className="card" style={{ padding: 0 }}>
        <table className="reviews">
          <thead>
            <tr>
              <th>Brief</th>
              <th>Associate</th>
              <th>When</th>
              <th>Result</th>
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
                  {new Date(r.createdAt).toLocaleDateString()}
                </td>
                <td>
                  <span style={{ display: "inline-flex", gap: 6 }}>
                    {r.fail > 0 && <Pill verdict="fail" />}
                    {r.warning > 0 && <Pill verdict="warning" />}
                    {r.pass > 0 && <Pill verdict="pass" />}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
