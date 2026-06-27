import path from "node:path";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";

const UPLOAD_DIR = path.join(process.cwd(), "data", "uploads");

function ensureDir() {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

function filePath(id: string): string {
  // id is a server-generated UUID; constrain to a safe filename regardless.
  const safe = id.replace(/[^a-zA-Z0-9_-]/g, "");
  return path.join(UPLOAD_DIR, `${safe}.docx`);
}

export function saveOriginalDocx(id: string, buf: Uint8Array): void {
  ensureDir();
  writeFileSync(filePath(id), buf);
}

export function readOriginalDocx(id: string): Buffer | null {
  const p = filePath(id);
  if (!existsSync(p)) return null;
  return readFileSync(p);
}
