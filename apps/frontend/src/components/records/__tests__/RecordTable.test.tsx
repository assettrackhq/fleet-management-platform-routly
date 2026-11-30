import { SidePanel } from '@routly/ui';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecordTable } from '../RecordTable';
import { base, rows } from './recordTableFixtures';

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

const columnStore = vi.hoisted(() => ({ saved: [] as string[], setColumns: vi.fn() }));

vi.mock('@/hooks/useTableColumns', () => ({
  useTableColumns: () => ({ columns: columnStore.saved, setColumns: columnStore.setColumns }),
}));

describe('RecordTable', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    columnStore.saved = [];
  });

  it('sorts by header click, toggling direction on repeat', () => {
    const onSortChange = vi.fn();
    const { rerender } = render(<RecordTable {...base} onSortChange={onSortChange} />);

    fireEvent.click(screen.getByRole('columnheader', { name: /name/i }));
    expect(onSortChange).toHaveBeenCalledWith({ field: 'name', direction: 'asc' });

    rerender(
      <RecordTable
        {...base}
        onSortChange={onSortChange}
        sort={{ field: 'name', direction: 'asc' }}
      />
    );
    fireEvent.click(screen.getByRole('columnheader', { name: /name/i }));
    expect(onSortChange).toHaveBeenCalledWith({ field: 'name', direction: 'desc' });
  });

  it('leaves an unsortable header silent', () => {
    const onSortChange = vi.fn();
    render(<RecordTable {...base} onSortChange={onSortChange} />);

    fireEvent.click(screen.getByRole('columnheader', { name: /note/i }));
    expect(onSortChange).not.toHaveBeenCalled();
  });

  it('announces aria-sort only on a sortable column in force', () => {
    const { rerender } = render(
      <RecordTable {...base} sort={{ field: 'note', direction: 'desc' }} />
    );
    expect(screen.getByRole('columnheader', { name: /note/i })).not.toHaveAttribute('aria-sort');

    rerender(<RecordTable {...base} sort={{ field: 'name', direction: 'desc' }} />);
    expect(screen.getByRole('columnheader', { name: /name/i })).toHaveAttribute(
      'aria-sort',
      'descending'
    );
  });

  it('selects a row on click and on arrow keys', () => {
    const onSelect = vi.fn();
    render(<RecordTable {...base} onSelect={onSelect} />);
    const grid = screen.getByRole('grid');

    fireEvent.click(screen.getByText('Alpha'));
    expect(onSelect).toHaveBeenCalledWith({ id: 'a', name: 'Alpha' });

    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    expect(onSelect).toHaveBeenCalledWith(rows[0]);
  });

  it('renders the primary cell as a link a plain click does not follow', () => {
    const onSelect = vi.fn();
    render(<RecordTable {...base} onSelect={onSelect} />);

    const link = screen.getByRole('link', { name: 'Alpha' });
    expect(link).toHaveAttribute('href', '/items/a');
    // A plain click opens the panel instead of leaving the table.
    expect(fireEvent.click(link)).toBe(false);
    expect(onSelect).toHaveBeenCalledWith({ id: 'a', name: 'Alpha' });
  });

  it('leaves a modified click on the link to the browser', () => {
    const onSelect = vi.fn();
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<RecordTable {...base} onSelect={onSelect} />);

    // Not prevented, so the browser opens the href in a new tab itself.
    expect(fireEvent.click(screen.getByRole('link', { name: 'Alpha' }), { metaKey: true })).toBe(
      true
    );
    expect(onSelect).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();

    // Off the link the row has no href of its own, so the table opens one.
    fireEvent.click(screen.getAllByText('note')[0], { ctrlKey: true });
    expect(open).toHaveBeenCalledWith('/items/b', '_blank', 'noopener');
    open.mockRestore();
  });

  it('keeps the arrow travel while the record panel is open beside it', () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    // The panel is deliberately not a dialog: no focus trap, no scroll lock,
    // and the table under it stays the thing the keyboard is driving.
    render(
      <>
        <RecordTable {...base} onSelect={onSelect} selectedId="b" />
        <SidePanel labelledBy="panel-title" onClose={onClose}>
          <h2 id="panel-title">Bravo</h2>
        </SidePanel>
      </>
    );
    const grid = screen.getByRole('grid');
    grid.focus();
    expect(grid).toHaveFocus();

    fireEvent.keyDown(grid, { key: 'ArrowDown' });
    expect(onSelect).toHaveBeenCalledWith({ id: 'a', name: 'Alpha' });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('shows the count footer and the empty state', () => {
    render(<RecordTable {...base} />);
    expect(screen.getByText('2 of 2')).toBeInTheDocument();

    render(<RecordTable {...base} rows={[]} countText="0 of 0" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
  });

  it('hands the column chooser to a filter row that asks for it', () => {
    // The toolbar already wraps; a second row holding one button is the line
    // the fleet screen reclaimed once before.
    render(
      <RecordTable
        {...base}
        filterBar={(columnChooser) => <div data-testid="toolbar">{columnChooser}</div>}
      />
    );

    const toolbar = screen.getByTestId('toolbar');

    expect(toolbar).toContainElement(screen.getByRole('button', { name: 'Columns' }));
  });

  it('moves a column above the one before it from the chooser', () => {
    columnStore.saved = ['name', 'note'];
    render(<RecordTable {...base} />);

    fireEvent.click(screen.getByRole('button', { name: /columns/i }));
    fireEvent.click(screen.getByRole('button', { name: /move note up/i }));

    expect(columnStore.setColumns).toHaveBeenCalledWith(['note', 'name']);
  });

  it('leaves the first column where it is', () => {
    columnStore.saved = ['name', 'note'];
    render(<RecordTable {...base} />);

    fireEvent.click(screen.getByRole('button', { name: /columns/i }));
    fireEvent.click(screen.getByRole('button', { name: /move name up/i }));

    expect(columnStore.setColumns).not.toHaveBeenCalled();
  });
  it('takes its height from the screen unless told to fill its parent', () => {
    const { container, rerender } = render(<RecordTable {...base} />);
    const root = container.firstElementChild as HTMLElement;
    const scroller = () => screen.getByRole('grid').parentElement as HTMLElement;
    const card = () => scroller().parentElement as HTMLElement;
    expect(root).not.toHaveClass('h-full');
    expect(card()).not.toHaveClass('min-h-0');

    // A board cell: the root takes the cell's height and the card shrinks
    // into what the title and footer leave, so the rows scroll inside.
    rerender(<RecordTable {...base} fill />);
    expect(root).toHaveClass('flex', 'h-full', 'min-h-0', 'flex-col');
    expect(card()).toHaveClass('min-h-0');
    expect(scroller()).toHaveClass('min-h-0', 'overflow-y-auto');
  });
});
