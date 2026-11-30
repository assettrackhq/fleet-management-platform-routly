import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import { buildExcel } from '../excel.js';

/**
 * The journal export opens in Excel: the route test can only assert the
 * plumbing (status, headers, non-empty body), because inject hands back a
 * string for binary payloads. The bytes themselves are pinned here, where
 * they are built — including a Cyrillic cell, which is the one the PDF
 * twin of this test covers on its side.
 */
describe('journal xlsx', () => {
  it('opens in Excel with header and rows', async () => {
    const buffer = await buildExcel(
      [
        {
          performedAt: '2026-09-01 10:00:00',
          vehicleName: 'Газель',
          plateNumber: 'M3-1',
          name: 'Замена масла',
          odometerKm: 99000,
          cost: '312.40',
          currency: 'EUR',
        },
      ],
      [
        { key: 'performedAt', label: 'Date' },
        { key: 'vehicleName', label: 'Vehicle' },
        { key: 'plateNumber', label: 'Plate' },
        { key: 'name', label: 'Service' },
        { key: 'odometerKm', label: 'Odometer (km)', format: 'number' },
        { key: 'cost', label: 'Cost' },
        { key: 'currency', label: 'Currency' },
      ],
      { sheetName: 'Service history', headerFillArgb: 'FF4472C4' }
    );

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
    const sheet = workbook.worksheets[0];
    expect(sheet.rowCount).toBe(2);
    const header = sheet.getRow(1).values as unknown[];
    expect(header).toContain('Vehicle');
    expect((sheet.getRow(2).values as unknown[]).join(' ')).toContain('Газель');
  });
});
