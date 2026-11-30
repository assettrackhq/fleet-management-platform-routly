import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ExportControl } from '../ExportControl';

const open = () =>
  fireEvent.keyDown(screen.getByRole('button', { name: /Export/ }), { key: 'Enter' });

describe('ExportControl', () => {
  it('is one button: the formats live in its menu, not in a select beside it', async () => {
    const onExport = vi.fn().mockResolvedValue(undefined);
    render(<ExportControl onExport={onExport} />);

    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

    open();
    const items = await screen.findAllByRole('menuitem');
    expect(items.map((item) => item.textContent)).toEqual(['CSV.csv', 'Excel.xlsx', 'PDF.pdf']);

    fireEvent.click(screen.getByRole('menuitem', { name: /PDF/ }));
    await waitFor(() => expect(onExport).toHaveBeenCalledWith('pdf', 'pdf'));
  });

  it('downloads straight away when only one format is served', async () => {
    const onExport = vi.fn().mockResolvedValue(undefined);
    render(<ExportControl formats={['csv']} onExport={onExport} />);

    fireEvent.click(screen.getByRole('button', { name: /Export/ }));
    await waitFor(() => expect(onExport).toHaveBeenCalledWith('csv', 'csv'));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('hands back the key of a variant, so two PDFs stay apart', async () => {
    const onExport = vi.fn().mockResolvedValue(undefined);
    render(
      <ExportControl
        choices={[
          { key: 'pdf', format: 'pdf', label: 'PDF' },
          { key: 'pdf-receipts', format: 'pdf', label: 'PDF with receipts' },
        ]}
        onExport={onExport}
      />
    );

    open();
    fireEvent.click(await screen.findByRole('menuitem', { name: /receipts/ }));
    await waitFor(() => expect(onExport).toHaveBeenCalledWith('pdf', 'pdf-receipts'));
  });
});
