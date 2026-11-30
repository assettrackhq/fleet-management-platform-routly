import { createRequire } from 'node:module';
import pdfmakeModule from 'pdfmake';

/**
 * Roboto, the TrueType family pdfmake ships, rather than the standard
 * Helvetica. The standard fonts are WinAnsi: no Cyrillic, so a Russian PDF —
 * or a vehicle called «Газель» in an English one — printed as garbage.
 *
 * Registered once per process: every PDF builder imports this module, and
 * `addFonts` with the same family is idempotent.
 */
interface PdfMakeFonts {
  addFonts: (fonts: Record<string, Record<string, string>>) => void;
}

const requireCjs = createRequire(import.meta.url);
const fonts = requireCjs('pdfmake/fonts/Roboto.js') as Record<string, Record<string, string>>;
(pdfmakeModule as unknown as PdfMakeFonts).addFonts(fonts);
