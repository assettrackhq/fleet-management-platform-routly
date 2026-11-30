import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SearchInput } from '../SearchInput';

/**
 * Nine screens each placed their own magnifier at `left-3` over an `Input`
 * whose text also starts at `px-3`, so the icon sat on the first letter of the
 * placeholder on every search field in the product.
 */
describe('SearchInput', () => {
  it('leaves room for the icon rather than putting it on the text', () => {
    render(<SearchInput value="" onValueChange={vi.fn()} placeholder="Search vehicles…" />);
    expect(screen.getByPlaceholderText('Search vehicles…').className).toContain('pl-9');
  });

  it('reports what was typed', () => {
    const onValueChange = vi.fn();
    render(<SearchInput value="" onValueChange={onValueChange} placeholder="Search…" />);

    fireEvent.change(screen.getByPlaceholderText('Search…'), { target: { value: 'truck' } });

    expect(onValueChange).toHaveBeenCalledWith('truck');
  });

  it('offers a way out of a filter once one is set', () => {
    const onValueChange = vi.fn();
    render(<SearchInput value="truck" onValueChange={onValueChange} />);

    fireEvent.click(screen.getByLabelText('Clear search'));

    expect(onValueChange).toHaveBeenCalledWith('');
  });

  it('shows no clear button while the field is empty', () => {
    render(<SearchInput value="" onValueChange={vi.fn()} />);
    expect(screen.queryByLabelText('Clear search')).toBeNull();
  });

  it('keeps a long query from running under the clear button', () => {
    render(<SearchInput value="a long query" onValueChange={vi.fn()} placeholder="Search…" />);
    expect(screen.getByPlaceholderText('Search…').className).toContain('pr-9');
  });

  it('can suppress the clear button where an empty value is not meaningful', () => {
    render(<SearchInput value="truck" onValueChange={vi.fn()} clearable={false} />);
    expect(screen.queryByLabelText('Clear search')).toBeNull();
  });

  it('is named by its placeholder, which alone disappears on the first keystroke', () => {
    render(<SearchInput value="tr" onValueChange={vi.fn()} placeholder="Search vehicles…" />);
    expect(screen.getByRole('searchbox', { name: 'Search vehicles…' })).toHaveValue('tr');
  });

  it('has a name even when the caller gives no placeholder', () => {
    render(<SearchInput value="" onValueChange={vi.fn()} />);
    expect(screen.getByRole('searchbox')).toHaveAccessibleName();
  });

  it('lets an explicit aria-label win over the placeholder', () => {
    render(
      <SearchInput
        value=""
        onValueChange={vi.fn()}
        placeholder="Name or plate…"
        aria-label="Search vehicles"
      />
    );
    expect(screen.getByLabelText('Search vehicles')).toHaveAttribute(
      'placeholder',
      'Name or plate…'
    );
  });
});
