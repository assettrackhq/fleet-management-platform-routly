import { SegmentedControl } from '@routly/ui';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const OPTIONS = [
  { value: 'enter', label: 'Enter' },
  { value: 'exit', label: 'Exit' },
] as const;

describe('SegmentedControl', () => {
  it('announces itself as a choice, not a row of buttons', () => {
    render(<SegmentedControl options={OPTIONS} value="enter" onChange={() => {}} />);
    expect(screen.getByRole('radiogroup')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Enter' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Exit' })).not.toBeChecked();
  });

  it('reports the chosen value', () => {
    const onChange = vi.fn();
    render(<SegmentedControl options={OPTIONS} value="enter" onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Exit' }));
    expect(onChange).toHaveBeenCalledWith('exit');
  });

  it('renders with nothing chosen yet', () => {
    render(<SegmentedControl options={OPTIONS} value={undefined} onChange={() => {}} />);
    for (const o of OPTIONS) {
      expect(screen.getByRole('radio', { name: o.label })).not.toBeChecked();
    }
  });

  /**
   * The chosen option is raised out of the track, not filled with the brand.
   *
   * Three controls drew this shape three ways and two of them filled it, which
   * put the deepest colour in the palette on the tab you are already on —
   * stretched across the whole Alerts page — and left the slate palette, whose
   * brand is grey, with a grey block on a grey strip. The class names are
   * asserted here rather than the look, because the look is what the two
   * measurements in designSystem.test.ts already cover.
   */
  it('marks the chosen option on the muted ground instead of filling it with the brand', () => {
    render(<SegmentedControl options={OPTIONS} value="enter" onChange={() => {}} />);
    const chosen = screen.getByRole('radio', { name: 'Enter' });
    expect(chosen.className).toContain('bg-muted');
    expect(chosen.className).not.toMatch(/\bbg-primary\b/);
    expect(screen.getByRole('radiogroup').className).toContain('bg-card');
  });

  /**
   * `truncate` on the button itself does the wrong thing, and does it silently.
   * The button is a `justify-center` flex container, so an overflowing label is
   * clipped at BOTH ends and the ellipsis never appears: the Reports tab in
   * Russian rendered as "аннёные и по распис", the middle of its own sentence.
   * The label has to be its own box for the ellipsis to be the end of one.
   */
  it('cuts a long label at the end, with the whole of it still reachable', () => {
    const label = 'Сохранённые и по расписанию';
    render(
      <SegmentedControl options={[{ value: 'saved', label }]} value="saved" onChange={() => {}} />
    );

    const option = screen.getByRole('radio', { name: label });
    expect(option.className).not.toContain('truncate');
    expect(option.querySelector('span')?.className).toContain('truncate');
    // Truncated text is unreadable without it, and the tab is a whole sentence.
    expect(option).toHaveAttribute('title', label);
  });

  it('does not report a disabled option', () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl
        options={[
          { value: 'enter', label: 'Enter' },
          { value: 'exit', label: 'Exit', disabled: true },
        ]}
        value="enter"
        onChange={onChange}
      />
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Exit' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
