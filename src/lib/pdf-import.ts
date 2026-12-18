let workerConfigured = false;

async function loadPdfjs() {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  if (!workerConfigured) {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    workerConfigured = true;
  }
  return pdfjs;
}

export interface PdfImportResult {
  text: string;
  pages: number;
  fileName: string;
}

export async function extractPdfText(
  file: File,
  maxPages = 40,
  maxChars = 18_000,
): Promise<PdfImportResult> {
  const pdfjs = await loadPdfjs();
  const data = await file.arrayBuffer();
  const document = await pdfjs.getDocument({ data }).promise;
  const totalPages = document.numPages;
  const parts: string[] = [];
  const pageCount = Math.min(totalPages, maxPages);

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    const line = content.items
      .map((item) => ('str' in item && typeof item.str === 'string' ? item.str : ''))
      .filter(Boolean)
      .join(' ');
    if (line.trim()) parts.push(`Page ${pageNumber}: ${line.trim()}`);
    if (parts.join('\n').length >= maxChars) break;
  }

  await document.destroy();
  return {
    text: parts.join('\n\n').slice(0, maxChars),
    pages: totalPages,
    fileName: file.name,
  };
}
