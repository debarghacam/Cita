"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

interface CorpusInfo {
  dir: string;
  count: number;
}

const ASSOCIATES = [
  "Debargha Roy",
  "Eleni Koufali",
  "Hu Chi Wai",
  "Ulkar Farzaliyeva",
  "John (Intern)",
];

export default function Home() {
  const router = useRouter();
  const [dir, setDir] = useState("");
  const [corpus, setCorpus] = useState<CorpusInfo | null>(null);
  const [corpusErr, setCorpusErr] = useState("");
  const [associate, setAssociate] = useState("");
  const [associateCustom, setAssociateCustom] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  // Auto-connect to the default folder (CITA_CORPUS_DIR) on load.
  useEffect(() => {
    connect("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function connect(d: string) {
    setCorpusErr("");
    try {
      const res = await fetch(
        `/api/corpus${d ? `?dir=${encodeURIComponent(d)}` : ""}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to connect folder");
      setCorpus({ dir: data.dir, count: data.count });
      setDir(data.dir);
    } catch (e) {
      setCorpus(null);
      setCorpusErr(e instanceof Error ? e.message : "Failed to connect");
    }
  }

  async function submit() {
    setError("");
    if (!file && text.trim().length < 100) {
      setError("Upload a brief PDF or paste at least a paragraph of text.");
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.set("associate", associate || "Unknown associate");
      if (dir) form.set("dir", dir);
      if (file) form.set("file", file);
      else form.set("text", text);

      const res = await fetch("/api/review", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Review failed");
      router.push(`/review/${data.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Review failed");
      setBusy(false);
    }
  }

  return (
    <main className="container">
      <section className="hero">
        <h1>Every citation, verified before you file.</h1>
        <p>
          Upload an associate&apos;s brief. Cita checks each case for existence,
          faithful quotation, fair interpretation, and good-law standing — then
          suggests stronger authority where it&apos;s needed.
        </p>
      </section>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        {/* Connect folder */}
        <div className="card">
          <span className="label">Connected case repository</span>
          {corpus ? (
            <div>
              <div style={{ fontSize: 15, fontWeight: 600 }}>
                {corpus.count} cases indexed
              </div>
              <div className="muted" style={{ marginTop: 4, wordBreak: "break-all" }}>
                {corpus.dir}
              </div>
            </div>
          ) : (
            <div className="muted">{corpusErr || "Not connected"}</div>
          )}
          <div style={{ marginTop: 16 }}>
            <span className="label">Folder path on this computer</span>
            <div className="row">
              <input
                className="input"
                placeholder="/path/to/your/case-law-folder"
                value={dir}
                onChange={(e) => setDir(e.target.value)}
              />
              <button
                className="btn ghost"
                style={{ flex: "0 0 auto" }}
                onClick={() => connect(dir)}
              >
                Connect
              </button>
            </div>
          </div>
        </div>

        {/* Associate */}
        <div className="card">
          <span className="label">Associate</span>
          <select
            className="input"
            value={associateCustom ? "__custom__" : associate}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "__custom__") {
                setAssociateCustom(true);
                setAssociate("");
              } else {
                setAssociateCustom(false);
                setAssociate(v);
              }
            }}
          >
            <option value="" disabled>
              Select an associate…
            </option>
            {ASSOCIATES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
            <option value="__custom__">Custom…</option>
          </select>
          {associateCustom && (
            <input
              className="input"
              style={{ marginTop: 10 }}
              placeholder="Enter associate name"
              value={associate}
              autoFocus
              onChange={(e) => setAssociate(e.target.value)}
            />
          )}
          <div className="muted" style={{ marginTop: 14 }}>
            The brief is checked citation by citation against the connected
            repository and public case law.
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <span className="label">The brief</span>
        <div className="brief-stack">
          {/* Upload box */}
          <div className="brief-box">
            <div
              className={`dropzone ${drag ? "drag" : ""}`}
              onClick={() => fileInput.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                const f = e.dataTransfer.files?.[0];
                if (f) {
                  setFile(f);
                  setText("");
                }
              }}
            >
              {file ? (
                <div>
                  <div style={{ fontWeight: 600 }}>{file.name}</div>
                  <button
                    className="btn ghost"
                    style={{ marginTop: 12, padding: "6px 12px", fontSize: 13 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setFile(null);
                      if (fileInput.current) fileInput.current.value = "";
                    }}
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <>
                  Drop a PDF, DOCX, or TXT here, or <u>browse</u>
                </>
              )}
            </div>
            <input
              ref={fileInput}
              type="file"
              accept=".pdf,.docx,.txt"
              style={{ display: "none" }}
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                setFile(f);
                if (f) setText("");
              }}
            />
          </div>

          <div className="or-divider">or</div>

          {/* Paste box */}
          <div className="brief-box">
            <textarea
              className="input"
              placeholder="Paste the full brief text here."
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={!!file}
            />
          </div>
        </div>
        {error && (
          <div style={{ color: "var(--fail)", fontSize: 14, marginTop: 12 }}>
            {error}
          </div>
        )}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            marginTop: 18,
          }}
        >
          <button className="btn" onClick={submit} disabled={busy}>
            {busy && <span className="spinner" />}
            {busy ? "Verifying citations…" : "Verify citations"}
          </button>
          {busy && (
            <span className="muted">
              Running the full pipeline across every citation — this can take a
              couple of minutes.
            </span>
          )}
        </div>
      </div>
    </main>
  );
}
