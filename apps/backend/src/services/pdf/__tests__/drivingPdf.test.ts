import type { Content, ContentTable, TableCell } from 'pdfmake/interfaces';
import { describe, expect, it } from 'vitest';
import { getDefaultBrandingSettings } from '../../branding.js';
import { drivingScore } from '../../reports/__tests__/drivingFixture.js';
import { buildDocDefinition, exportToPdf } from '../exporter.js';

/**
 * The Driving Score PDF read as the document model pdfmake renders:
 * header lines, the five KPI cards, scores in their level's colour, and a
 * localized page footer on every page.
 */

const branding = { ...getDefaultBrandingSettings(), showPageNumbers: false };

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

describe('Driving Score PDF', () => {
  const ru = { ...drivingScore, config: { ...drivingScore.config, language: 'ru' } };

  it('heads the page with organisation, period, time zone and metric', () => {
    const doc = buildDocDefinition(ru, branding);
    const all = texts(doc.content);
    expect(all).toEqual(
      expect.arrayContaining([
        'Эко-вождение',
        'Организация: Acme',
        'Период: 2026-03-01 — 2026-03-01',
        'Часовой пояс: UTC',
        'Метрика: пробег (км)',
      ])
    );
  });

  it('restricts an explicit viewer selection and keeps its order, including blank columns', () => {
    const doc = buildDocDefinition(drivingScore, branding, ['score', 'plateNumber']);
    const body = table(doc.content as Content[]).table.body;
    expect(body[0].map((cell) => (cell as { text: string }).text)).toEqual([
      'Score',
      'Plate Number',
    ]);
    expect(body[1]).toHaveLength(2);
  });

  it('prints the five KPI cards', () => {
    const all = texts(buildDocDefinition(drivingScore, branding).content);
    for (const label of [
      'Average score',
      'Average score, violators',
      'Violations',
      'Violations per 100 km',
      'Cost per 100 km',
    ]) {
      expect(all).toContain(label);
    }
  });

  it('colours a score by its level, as the screen does', () => {
    const body = table(buildDocDefinition(ru, branding).content as Content[]).table.body;
    const header = body[0].map((cell) => (cell as { text: string }).text);
    const anna = body[1] as Array<TableCell & { text: string; color?: string }>;
    const score = anna[header.indexOf('Оценка')];
    expect(score).toMatchObject({ text: '40', color: '#CD171E' });
    expect(anna[header.indexOf('Уровень')]).toMatchObject({ text: 'Плохо', color: '#CD171E' });
    // The criterion cell is the screen's `count · amount (cost)`.
    expect(anna[header.indexOf('Speeding')].text).toBe('1 · 20 (60)');
    // The totals row closes the table, labelled in the reader's language.
    expect(body).toHaveLength(3);
    expect((body[2][0] as { text: string }).text).toBe('Итого');
  });

  it('numbers every page in the reader’s language, whatever the branding says', () => {
    const footer = buildDocDefinition(ru, branding).footer as (
      page: number,
      count: number
    ) => { text: string };
    expect(footer(2, 3).text).toBe('Стр. 2 из 3');
    const en = buildDocDefinition(drivingScore, branding).footer as typeof footer;
    expect(en(1, 1).text).toBe('Page 1 of 1');
  });

  it('renders Cyrillic into a real PDF', async () => {
    const buffer = await exportToPdf(ru, branding);
    expect(buffer.subarray(0, 4).toString()).toBe('%PDF');
  });
});
