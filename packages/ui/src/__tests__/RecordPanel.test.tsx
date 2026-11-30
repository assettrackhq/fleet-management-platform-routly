import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FieldRow, FieldSection } from '../FieldSection';
import { RecordHeader } from '../RecordHeader';

describe('RecordHeader', () => {
  const props = {
    titleId: 'record-title',
    icon: <span>icon</span>,
    title: 'Truck 021',
    subtitle: 'Created 2 months ago',
    expandHref: '/dashboard/vehicles/v1',
    expandLabel: 'Open full page',
    windowHref: '/dashboard/vehicles/v1',
    windowLabel: 'Open in new window',
    onClose: vi.fn(),
    closeLabel: 'Close panel',
  };

  it('names the record and links out twice', () => {
    render(<RecordHeader {...props} />);

    expect(screen.getByRole('heading', { name: 'Truck 021' })).toBeInTheDocument();
    expect(screen.getByText('Created 2 months ago')).toBeInTheDocument();

    const expand = screen.getByRole('link', { name: 'Open full page' });
    expect(expand).toHaveAttribute('href', '/dashboard/vehicles/v1');
    expect(expand).not.toHaveAttribute('target');

    const popup = screen.getByRole('link', { name: 'Open in new window' });
    expect(popup).toHaveAttribute('target', '_blank');
    expect(popup.getAttribute('rel')).toContain('noopener');
  });

  it('closes back to the table', () => {
    const onClose = vi.fn();
    render(<RecordHeader {...props} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Close panel' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe('FieldSection', () => {
  it('opens the first section and collapses the rest on demand', () => {
    render(
      <>
        <FieldSection title="General" defaultOpen>
          <FieldRow label="Name">Truck 021</FieldRow>
        </FieldSection>
        <FieldSection title="System">
          <FieldRow label="ID">v1</FieldRow>
        </FieldSection>
      </>
    );

    expect(screen.getByText('Truck 021')).toBeInTheDocument();
    expect(screen.queryByText('v1')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'System' }));
    expect(screen.getByText('v1')).toBeInTheDocument();
  });

  it('reads a missing value as a dash', () => {
    render(
      <FieldSection title="General" defaultOpen>
        <FieldRow label="Driver">{null}</FieldRow>
      </FieldSection>
    );
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});
