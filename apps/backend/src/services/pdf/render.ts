import pdfmakeModule from 'pdfmake';
import type { TDocumentDefinitions } from 'pdfmake/interfaces';
import './fonts.js';

// pdfmake v0.3 exports a singleton instance whose API differs from v0.2, and
// its published types still describe v0.2 — hence the cast.
interface PdfMake03 {
  createPdf: (docDefinition: TDocumentDefinitions) => {
    pdfDocumentPromise: Promise<{
      on: (event: string, callback: (data: Buffer) => void) => void;
      end: () => void;
    }>;
  };
}

const pdfmake = pdfmakeModule as unknown as PdfMake03;

/** A document definition rendered to bytes: one copy for every PDF the backend writes. */
export async function renderPdf(docDefinition: TDocumentDefinitions): Promise<Buffer> {
  const pdfDoc = await pdfmake.createPdf(docDefinition).pdfDocumentPromise;

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    pdfDoc.on('data', (chunk) => chunks.push(chunk));
    pdfDoc.on('end', () => resolve(Buffer.concat(chunks)));
    pdfDoc.on('error', reject);
    pdfDoc.end();
  });
}
