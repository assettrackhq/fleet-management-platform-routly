import { z } from 'zod';

const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/);

export const brandingSettingsSchema = z.object({
  primaryColor: hexColor.optional().describe('Primary report color as #RRGGBB.'),
  secondaryColor: hexColor.optional().describe('Secondary report color as #RRGGBB.'),
  companyName: z.string().max(100).optional().describe('Company name shown on reports, max 100.'),
  companyAddress: z.string().max(200).optional().describe('Company address on reports, max 200.'),
  companyPhone: z.string().max(30).optional().describe('Company phone on reports, max 30.'),
  companyEmail: z
    .string()
    .email()
    .max(100)
    .optional()
    .describe('Company email on reports, max 100.'),
  footerText: z.string().max(200).optional().describe('Footer text on every report page, max 200.'),
  showPageNumbers: z.boolean().optional().describe('Whether reports print page numbers.'),
  showGeneratedDate: z.boolean().optional().describe('Whether reports print the generation date.'),
});
