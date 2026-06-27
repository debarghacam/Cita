export function Pill({ verdict }: { verdict: string }) {
  const label =
    verdict === "verified_corpus"
      ? "verified · corpus"
      : verdict === "verified_external"
        ? "verified · external"
        : verdict;
  const cls =
    verdict === "pass" || verdict.startsWith("verified")
      ? "pass"
      : verdict === "warning" || verdict === "uncertain"
        ? "warning"
        : verdict === "fail" || verdict === "fabricated"
          ? "fail"
          : "abstain";
  return (
    <span className={`pill ${cls}`}>
      <span className="pdot" />
      {label}
    </span>
  );
}
