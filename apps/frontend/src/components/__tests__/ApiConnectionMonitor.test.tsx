import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiConnectionMonitor } from '../ApiConnectionMonitor';

const health = vi.hoisted(() => ({ current: { status: 'connected' } as Record<string, unknown> }));

vi.mock('@/hooks', () => ({
  useApiHealth: () => ({ data: health.current, isLoading: false, refetch: vi.fn() }),
}));

/**
 * The "reconnected" banner is meant to stay for three seconds and go. It used
 * to clear its own timer by resetting a state value the effect depended on, so
 * it stayed forever.
 */
describe('ApiConnectionMonitor', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the failure, then hides the reconnected banner after 3 s', () => {
    health.current = { status: 'error', error: 'down' };
    const { rerender } = render(<ApiConnectionMonitor />);
    expect(screen.getByText('down')).toBeInTheDocument();

    health.current = { status: 'connected', latency: 20 };
    rerender(<ApiConnectionMonitor />);
    expect(screen.getByText('API connected')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.queryByText('API connected')).toBeNull();
  });

  it('stays hidden when it was never in error', () => {
    health.current = { status: 'connected', latency: 20 };
    render(<ApiConnectionMonitor />);
    expect(screen.queryByText('API connected')).toBeNull();
  });
});
