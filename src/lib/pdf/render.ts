import { chromium, type Browser } from "playwright-core";
import { PDFDocument } from "pdf-lib";
import type { PageSize } from "@/lib/schemas/resume";

export interface RenderRequest {
  url: string;
  pageSize: PageSize;
  title: string;
  author: string;
}

export interface RenderResult {
  bytes: Uint8Array;
  pageCount: number;
}

/**
 * Renders the dedicated print route to a real, text-selectable PDF with
 * headless Chromium. Never a screenshot: page.pdf() produces vector text with
 * embedded font subsets and live hyperlinks.
 *
 * Requires a Chromium binary — either playwright's own download or an
 * explicit CHROMIUM_PATH (see README "PDF runtime requirements").
 */
export async function renderPdf(request: RenderRequest): Promise<RenderResult> {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    const response = await page.goto(request.url, { waitUntil: "networkidle", timeout: 20_000 });
    if (!response || !response.ok()) {
      throw new Error(`Print route returned ${response ? response.status() : "no response"}`);
    }
    // The print page signals readiness after client-side pagination completes —
    // a deterministic condition, not an arbitrary timeout.
    await page.waitForSelector("[data-print-ready='true']", { timeout: 15_000 });

    const raw = await page.pdf({
      format: request.pageSize === "A4" ? "A4" : "Letter",
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0", right: "0", bottom: "0", left: "0" },
    });

    // Post-process with pdf-lib: set document metadata and count pages.
    const doc = await PDFDocument.load(raw);
    doc.setTitle(request.title);
    doc.setAuthor(request.author);
    doc.setProducer("CompactCV");
    doc.setCreator("CompactCV");
    const bytes = await doc.save();
    return { bytes, pageCount: doc.getPageCount() };
  } finally {
    await browser.close();
  }
}

async function launchBrowser(): Promise<Browser> {
  const executablePath = process.env.CHROMIUM_PATH || undefined;
  return chromium.launch({
    executablePath,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"],
  });
}
