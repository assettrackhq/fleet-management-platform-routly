import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { Report } from '../reports/index.js';
import { buildFooter, buildHeader, type PdfBrandingSettings } from './chrome.js';
import { buildDataTable } from './dataTable.js';
import { buildDrivingHeader, buildDrivingTable, buildKpiCards } from './driving.js';
import { type PdfStrings, pdfStrings } from './i18n.js';
import { renderPdf } from './render.js';
import { getPdfStyles, getTableLayout } from './styles.js';

export type { PdfBrandingSettings } from './chrome.js';

function buildReportInfo(
  report: Report,
  branding: PdfBrandingSettings,
  strings: PdfStrings
): Content {
  const from = report.config.from.toISOString().split('T')[0];
  const to = report.config.to.toISOString().split('T')[0];

  const content: Content[] =
    report.type === 'DRIVING_SCORE' || report.type === 'VIOLATIONS'
      ? [buildDrivingHeader(report, strings)]
      : [
          { text: strings.title[report.type], style: 'subheader' },
          {
            text: `${strings.period}: ${from} - ${to}`,
            style: 'companyInfo',
            margin: [0, 0, 0, 5],
          },
        ];

  if (branding.showGeneratedDate) {
    content.push({
      text: `${strings.generated}: ${report.generatedAt.toISOString().replace('T', ' ').slice(0, 19)}`,
      style: 'companyInfo',
      margin: [0, 0, 0, 10],
    });
  }

  return { stack: content };
}

/**
 * The document, before it is a PDF: what the tests read. The Driving Score
 * reports get their own header, KPI cards and coloured table, and always
 * number their pages, whatever the branding says.
 */
export function buildDocDefinition(
  report: Report,
  branding: PdfBrandingSettings,
  columns?: string[]
): TDocumentDefinitions {
  if (columns) report = { ...report, config: { ...report.config, columns } };
  const strings = pdfStrings(report.config.language);
  const isDriving = report.type === 'DRIVING_SCORE' || report.type === 'VIOLATIONS';
  const showPageNumbers = isDriving || branding.showPageNumbers;

  return {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [40, 60, 40, 60],
    defaultStyle: { font: 'Roboto' },
    styles: getPdfStyles(branding.primaryColor),
    content: [
      buildHeader(branding),
      buildReportInfo(report, branding, strings),
      ...(report.type === 'DRIVING_SCORE' ? [buildKpiCards(report, strings)] : []),
      !columns && (report.type === 'DRIVING_SCORE' || report.type === 'VIOLATIONS')
        ? buildDrivingTable(report, strings)
        : buildDataTable(report, strings),
    ],
    footer: (currentPage, pageCount) =>
      buildFooter(branding, strings, showPageNumbers, currentPage, pageCount),
  };
}

export async function exportToPdf(
  report: Report,
  branding: PdfBrandingSettings,
  columns?: string[]
): Promise<Buffer> {
  return renderPdf(buildDocDefinition(report, branding, columns));
}

export interface PdfTableColumn {
  label: string;
}

/**
 * A titled table for the exports that are not reports: same Roboto (so
 * Cyrillic survives), same header/footer chrome as every other PDF.
 */
export async function exportTableToPdf(
  title: string,
  columns: PdfTableColumn[],
  rows: string[][],
  branding: PdfBrandingSettings
): Promise<Buffer> {
  const strings = pdfStrings('en');
  const docDefinition: TDocumentDefinitions = {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [40, 60, 40, 60],
    defaultStyle: { font: 'Roboto' },
    styles: getPdfStyles(branding.primaryColor),
    content: [
      buildHeader(branding),
      { text: title, style: 'subheader', margin: [0, 0, 0, 10] },
      {
        table: {
          headerRows: 1,
          widths: columns.map(() => 'auto'),
          body: [
            columns.map((col) => ({ text: col.label, style: 'tableHeader' })),
            ...rows.map((row) => row.map((cell) => ({ text: cell, style: 'tableCell' }))),
          ],
        },
        layout: getTableLayout(),
      },
    ],
    footer: (currentPage, pageCount) =>
      buildFooter(branding, strings, branding.showPageNumbers, currentPage, pageCount),
  };

  return renderPdf(docDefinition);
}
