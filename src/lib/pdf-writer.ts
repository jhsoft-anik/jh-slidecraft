/**
 * Minimal PDF writer — no dependencies.
 *
 * One page per JPEG image at 13.333 × 7.5 in (the PPTX page size), image
 * stretched to fill the page. Kept free of imports so the byte layout can be
 * smoke-tested outside the browser.
 */

export interface PdfPage {
  jpeg: Uint8Array;
  width: number;
  height: number;
}

export const PDF_PAGE_W = 960; // pt — 13.333 in at 72 dpi
export const PDF_PAGE_H = 540; // pt — 7.5 in at 72 dpi

/** Byte-accurate writer — xref offsets must count real bytes, not chars. */
class ByteWriter {
  private chunks: Uint8Array[] = [];
  private size = 0;

  get length(): number {
    return this.size;
  }

  text(value: string): void {
    const bytes = new Uint8Array(value.length);
    for (let index = 0; index < value.length; index += 1) {
      bytes[index] = value.charCodeAt(index) & 0xff;
    }
    this.push(bytes);
  }

  raw(bytes: Uint8Array): void {
    this.push(bytes);
  }

  concat(): Uint8Array {
    const out = new Uint8Array(this.size);
    let offset = 0;
    for (const chunk of this.chunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    return out;
  }

  private push(bytes: Uint8Array): void {
    this.chunks.push(bytes);
    this.size += bytes.length;
  }
}

export function dataUrlToBytes(dataUrl: string): Uint8Array {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

export function buildPdfBytes(pages: PdfPage[]): Uint8Array {
  const writer = new ByteWriter();
  writer.text('%PDF-1.4\n');

  const objectCount = 2 + pages.length * 3;
  const offsets = new Array<number>(objectCount + 1).fill(0);
  const startObject = (number: number) => {
    offsets[number] = writer.length;
    writer.text(`${number} 0 obj\n`);
  };
  const endObject = () => writer.text('endobj\n');

  startObject(1);
  writer.text('<< /Type /Catalog /Pages 2 0 R >>\n');
  endObject();

  const kids = pages.map((_, index) => `${3 + index * 3} 0 R`).join(' ');
  startObject(2);
  writer.text(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>\n`);
  endObject();

  pages.forEach((page, index) => {
    const pageNumber = 3 + index * 3;
    const contentNumber = pageNumber + 1;
    const imageNumber = pageNumber + 2;

    startObject(pageNumber);
    writer.text(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_PAGE_W} ${PDF_PAGE_H}] ` +
        `/Resources << /XObject << /Im0 ${imageNumber} 0 R >> >> ` +
        `/Contents ${contentNumber} 0 R >>\n`,
    );
    endObject();

    const content = `q ${PDF_PAGE_W} 0 0 ${PDF_PAGE_H} 0 0 cm /Im0 Do Q\n`;
    startObject(contentNumber);
    writer.text(`<< /Length ${content.length} >>\nstream\n`);
    writer.text(content);
    writer.text('endstream\n');
    endObject();

    startObject(imageNumber);
    writer.text(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode ` +
        `/Length ${page.jpeg.length} >>\nstream\n`,
    );
    writer.raw(page.jpeg);
    writer.text('\nendstream\n');
    endObject();
  });

  const xrefOffset = writer.length;
  writer.text(`xref\n0 ${objectCount + 1}\n`);
  writer.text('0000000000 65535 f \n');
  for (let number = 1; number <= objectCount; number += 1) {
    writer.text(`${String(offsets[number]).padStart(10, '0')} 00000 n \n`);
  }
  writer.text(
    `trailer\n<< /Size ${objectCount + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );
  return writer.concat();
}
