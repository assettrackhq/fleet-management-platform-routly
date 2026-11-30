import type { Content, ContentTable } from 'pdfmake/interfaces';
import { describe, expect, it } from 'vitest';
import { getDefaultBrandingSettings } from '../../branding.js';
import { buildSimpleDocDefinition, exportSimplePdf } from '../table.js';

/** Every string anywhere in a pdfmake content tree. */
function texts(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(texts);
  if (node && typeof node === 'object') return Object.values(node).flatMap(texts);
  return [];
}

function table(content: Content[]): ContentTable {
  return content.find((c) => typeof c === 'object' && c !== null && 'table' in c) as ContentTable;
}

const branding = getDefaultBrandingSettings();
const columns = [
  { key: 'vehicle', label: 'Vehicle' },
  { key: 'distance', label: 'Distance (km)' },
];
const rows = [
  { vehicle: 'Actros 1851', distance: 412.5 },
  { vehicle: 'FH16 750', distance: null },
];

describe('Simple PDF table', () => {
  it('heads the page with the title and renders one row per record', () => {
    const doc = buildSimpleDocDefinition({ title: 'Trips', columns, rows, branding });
    const all = texts(doc.content);
    expect(all).toContain('Trips');
    expect(all).toEqual(expect.arrayContaining(['Vehicle', 'Distance (km)', 'Actros 1851']));
    const body = table(doc.content as Content[]).table.body;
    // Header plus one row per record.
    expect(body).toHaveLength(rows.length + 1);
  });

  it('renders null cells empty rather than "null"', () => {
    const doc = buildSimpleDocDefinition({ title: 'Trips', columns, rows, branding });
    const all = texts(doc.content);
    expect(all).not.toContain('null');
    expect(all).not.toContain('undefined');
  });

  it('numbers pages when the branding asks for it', () => {
    const doc = buildSimpleDocDefinition({ title: 'Trips', columns, rows, branding });
    expect(doc.footer).toBeDefined();
    const noNumbers = buildSimpleDocDefinition({
      title: 'Trips',
      columns,
      rows,
      branding: { ...branding, showPageNumbers: false },
    });
    expect(noNumbers.footer).toBeUndefined();
  });

  it('produces a real PDF document', async () => {
    const buffer = await exportSimplePdf({ title: 'Trips', columns, rows, branding });
    expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(1000);
  });
});
