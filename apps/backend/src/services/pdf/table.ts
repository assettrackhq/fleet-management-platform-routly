import type { Content, ContentTable, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { BrandingSettings } from '../branding.js';
import { renderPdf } from './render.js';
import { getPdfStyles, getTableLayout } from './styles.js';

interface SimplePdfColumn {
  key: string;
  label: string;
}

export interface SimplePdfInput {
  title: string;
  /** One line under the title, e.g. the period the rows cover. */
  subtitle?: string;
  columns: SimplePdfColumn[];
  rows: Array<Record<string, unknown>>;
  branding: BrandingSettings;
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

/**
 * A titled table, for the exports that are rows and columns rather than a
 * Report: fuel overview, fuel events, the trips logbook. Same styles, header
 * and footer vocabulary as the report PDFs, so a CSV, an XLSX and a PDF of
 * one screen read as one family.
 */
export function buildSimpleDocDefinition(input: SimplePdfInput): TDocumentDefinitions {
  const { title, subtitle, columns, rows, branding } = input;

  const head: Content[] = [];
  if (branding.companyName) head.push({ text: branding.companyName, style: 'header' });
  head.push({ text: title, style: 'subheader' });
  if (subtitle) head.push({ text: subtitle, style: 'companyInfo', margin: [0, 0, 0, 10] });

  return {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [40, 60, 40, 60],
    defaultStyle: { font: 'Roboto' },
    styles: getPdfStyles(branding.primaryColor),
    content: [
      ...head,
      {
        table: {
          headerRows: 1,
          widths: columns.map(() => 'auto'),
          body: [
            columns.map((col) => ({ text: col.label, style: 'tableHeader' })),
            ...rows.map((row) =>
              columns.map((col) => ({ text: cellText(row[col.key]), style: 'tableCell' }))
            ),
          ],
        },
        layout: getTableLayout(),
      } satisfies ContentTable,
    ],
    footer: branding.showPageNumbers
      ? (currentPage: number, pageCount: number) => ({
          text: `${currentPage} / ${pageCount}`,
          style: 'footer',
          margin: [40, 10, 40, 0],
        })
      : undefined,
  };
}

export function exportSimplePdf(input: SimplePdfInput): Promise<Buffer> {
  return renderPdf(buildSimpleDocDefinition(input));
}
