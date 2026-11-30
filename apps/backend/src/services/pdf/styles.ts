import type { CustomTableLayout, StyleDictionary } from 'pdfmake/interfaces';

export function getPdfStyles(primaryColor: string): StyleDictionary {
  return {
    header: {
      fontSize: 18,
      bold: true,
      color: primaryColor,
      margin: [0, 0, 0, 10],
    },
    subheader: {
      fontSize: 12,
      bold: true,
      color: '#374151',
      margin: [0, 10, 0, 5],
    },
    tableHeader: {
      bold: true,
      fontSize: 9,
      color: '#FFFFFF',
      fillColor: primaryColor,
    },
    tableCell: {
      fontSize: 8,
      color: '#374151',
    },
    totalsRow: {
      bold: true,
      fontSize: 8,
      fillColor: '#E5E7EB',
    },
    footer: {
      fontSize: 8,
      color: '#6B7280',
      alignment: 'center' as const,
    },
    companyInfo: {
      fontSize: 9,
      color: '#6B7280',
    },
    kpiLabel: {
      fontSize: 8,
      color: '#6B7280',
      margin: [6, 4, 6, 0],
    },
    kpiValue: {
      fontSize: 16,
      bold: true,
      color: '#1F1F1F',
      margin: [6, 0, 6, 4],
    },
  };
}

export function getTableLayout(): CustomTableLayout {
  return {
    hLineWidth: () => 0.5,
    vLineWidth: () => 0.5,
    hLineColor: () => '#E5E7EB',
    vLineColor: () => '#E5E7EB',
    paddingLeft: () => 4,
    paddingRight: () => 4,
    paddingTop: () => 3,
    paddingBottom: () => 3,
  };
}
