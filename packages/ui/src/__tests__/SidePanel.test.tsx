import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Popover, PopoverContent, PopoverTrigger } from '../Popover';
import { SidePanel } from '../SidePanel';

function Harness({ onClose = vi.fn() }: { onClose?: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>
        Open
      </button>
      {isOpen && (
        <SidePanel
          labelledBy="panel-title"
          onClose={() => {
            onClose();
            setIsOpen(false);
          }}
        >
          <h2 id="panel-title">Record</h2>
          <button type="button">Inside</button>
        </SidePanel>
      )}
    </>
  );
}

function open() {
  render(<Harness />);
  const opener = screen.getByRole('button', { name: 'Open' });
  opener.focus();
  fireEvent.click(opener);
  return opener;
}

describe('SidePanel', () => {
  it('closes on Escape', () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByRole('complementary')).toBeNull();
  });

  it('returns focus to the opener when it closes', () => {
    const opener = open();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(opener).toHaveFocus();
  });

  it('leaves focus alone while open: the table stays usable', () => {
    const opener = open();
    // A modal would have yanked focus inside; the panel must not — the
    // reader's hands are on the table, and arrows keep moving the selection
    // under the panel.
    expect(opener).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Inside' })).not.toHaveFocus();
  });

  it('leaves Escape to whatever is open above it', () => {
    const onClose = vi.fn();
    function WithPopover() {
      const [isPopoverOpen, setPopoverOpen] = useState(false);
      return (
        <>
          <Popover open={isPopoverOpen} onOpenChange={setPopoverOpen}>
            <PopoverTrigger>Columns</PopoverTrigger>
            <PopoverContent>
              <button type="button">Speed</button>
            </PopoverContent>
          </Popover>
          <SidePanel labelledBy="panel-title" onClose={onClose}>
            <h2 id="panel-title">Record</h2>
          </SidePanel>
        </>
      );
    }
    render(<WithPopover />);
    // The column chooser over the panel: Escape dismisses the popover, which
    // marks the key handled. The panel must not take it as well, or one Escape
    // loses the record the reader was reading.
    fireEvent.click(screen.getByRole('button', { name: 'Columns' }));
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('complementary')).toBeInTheDocument();
  });
});

describe('SidePanel on a phone', () => {
  const swipe = (from: number, to: number) => {
    const { container } = render(
      <SidePanel labelledBy="panel-title" onClose={onClose}>
        <h2 id="panel-title">Record</h2>
      </SidePanel>
    );
    const grip = container.querySelector('aside > div[aria-hidden="true"]') as HTMLElement;
    fireEvent.touchStart(grip, { touches: [{ clientY: from }] });
    fireEvent.touchEnd(grip, { changedTouches: [{ clientY: to }] });
  };
  const onClose = vi.fn();

  it('closes when the grip is pulled down far enough', () => {
    onClose.mockClear();
    swipe(100, 200);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stays open for a short drag or an upward one', () => {
    onClose.mockClear();
    swipe(100, 130);
    swipe(200, 100);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps clear of the notch and the home indicator', () => {
    render(
      <SidePanel labelledBy="panel-title" onClose={() => undefined}>
        <h2 id="panel-title">Record</h2>
      </SidePanel>
    );
    const panel = screen.getByRole('complementary');
    expect(panel.className).toContain('pt-[var(--safe-top)]');
    expect(panel.className).toContain('pb-[var(--safe-bottom)]');
  });
});
