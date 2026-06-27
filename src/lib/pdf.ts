import { readFile } from "node:fs/promises";
import { extractText, getDocumentProxy } from "unpdf";

export interface PdfExtraction {
  text: string;
  pages: number;
  isScanned: boolean; // true when little/no extractable text (image-only PDF)
}

export async function extractPdf(filePath: string): Promise<PdfExtraction> {
  const buf = await readFile(filePath);
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const { text, totalPages } = await extractText(pdf, { mergePages: true });
  const cleaned = (text ?? "").replace(/\s+\n/g, "\n").trim();
  // Heuristic: scanned/image PDFs yield almost no characters per page.
  const isScanned = cleaned.length < Math.max(200, totalPages * 40);
  return { text: cleaned, pages: totalPages, isScanned };
}

export async function extractPdfFromBuffer(
  buf: Uint8Array
): Promise<PdfExtraction> {
  const pdf = await getDocumentProxy(buf);
  const { text, totalPages } = await extractText(pdf, { mergePages: true });
  const cleaned = (text ?? "").replace(/\s+\n/g, "\n").trim();
  const isScanned = cleaned.length < Math.max(200, totalPages * 40);
  return { text: cleaned, pages: totalPages, isScanned };
}
