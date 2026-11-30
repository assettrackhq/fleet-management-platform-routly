import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HeadersEditor } from '../HeadersEditor';

/**
 * "Custom headers" sat above the rows as a `<label>` that named nothing, and
 * the two inputs of a row had only their placeholders — which vanish with the
 * first character typed.
 */
describe('HeadersEditor', () => {
  it('names the list and both inputs of a row', () => {
    render(
      <HeadersEditor pairs={[{ id: 'a', key: 'X-Token', value: 'secret' }]} onChange={vi.fn()} />
    );

    const group = screen.getByRole('group', { name: 'Custom headers' });
    expect(within(group).getByLabelText('Header')).toHaveValue('X-Token');
    expect(within(group).getByLabelText('Value')).toHaveValue('secret');
  });
});
