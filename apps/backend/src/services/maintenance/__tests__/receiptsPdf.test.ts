import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { mergePdfs, withinBudget } from '../receiptsPdf.js';

async function onePage(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.addPage([400, 300]);
  return Buffer.from(await doc.save());
}

/**
 * The PDF merge, pinned where it happens: inject hands back a string for
 * binary payloads, so page counts can only be asserted on real buffers.
 */
describe('mergePdfs', () => {
  it('appends donor pages after the journal', async () => {
    const merged = await mergePdfs(await onePage(), [await onePage(), await onePage()]);
    const doc = await PDFDocument.load(merged);
    expect(doc.getPageCount()).toBe(3);
  });

  it('skips corrupt donors instead of sinking the journal', async () => {
    const merged = await mergePdfs(await onePage(), [Buffer.from('not a pdf')]);
    const doc = await PDFDocument.load(merged);
    expect(doc.getPageCount()).toBe(1);
  });
});

describe('withinBudget', () => {
  const file = (storageKey: string, sizeBytes: number) => ({ storageKey, sizeBytes });

  it('passes over a file that does not fit and keeps the smaller ones after it', () => {
    const picked = withinBudget([file('a', 40), file('big', 70), file('b', 50)], 100, 10);
    expect(picked.map((f) => f.storageKey)).toEqual(['a', 'b']);
  });

  it('stops at the file count', () => {
    const picked = withinBudget([file('a', 1), file('b', 1), file('c', 1)], 100, 2);
    expect(picked.map((f) => f.storageKey)).toEqual(['a', 'b']);
  });
});
