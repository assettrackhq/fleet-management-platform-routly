import type { Content } from 'pdfmake/interfaces';
import type { BrandingSettings } from '../branding.js';
import type { PdfStrings } from './i18n.js';

/**
 * The branded frame around every report PDF: the company block on top, the
 * footer text and page numbers below.
 */

export interface PdfBrandingSettings extends BrandingSettings {
  logoBase64?: string | null;
}

export function buildHeader(branding: PdfBrandingSettings): Content {
  const headerContent: Content[] = [];

  if (branding.logoBase64) {
    headerContent.push({
      image: branding.logoBase64,
      width: 100,
      margin: [0, 0, 0, 10],
    });
  }

  if (branding.companyName) {
    headerContent.push({ text: branding.companyName, style: 'header' });
  }

  const companyDetails: string[] = [];
  if (branding.companyAddress) companyDetails.push(branding.companyAddress);
  if (branding.companyPhone) companyDetails.push(`Phone: ${branding.companyPhone}`);
  if (branding.companyEmail) companyDetails.push(`Email: ${branding.companyEmail}`);

  if (companyDetails.length > 0) {
    headerContent.push({
      text: companyDetails.join(' | '),
      style: 'companyInfo',
      margin: [0, 0, 0, 10],
    });
  }

  return { stack: headerContent };
}

export function buildFooter(
  branding: PdfBrandingSettings,
  strings: PdfStrings,
  showPageNumbers: boolean,
  currentPage: number,
  pageCount: number
): Content {
  const footerParts: string[] = [];

  if (branding.footerText) {
    footerParts.push(branding.footerText);
  }

  if (showPageNumbers) {
    footerParts.push(strings.page(currentPage, pageCount));
  }

  return {
    text: footerParts.join(' | '),
    style: 'footer',
    margin: [40, 10, 40, 0],
  };
}
