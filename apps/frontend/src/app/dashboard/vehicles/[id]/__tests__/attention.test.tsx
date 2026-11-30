import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import type { MaintenancePlanView } from '@/lib/api';
import { AttentionStrip } from '../attention/AttentionStrip';
import { type AttentionInput, buildAttention } from '../attention/buildAttention';

const t = i18n.t.bind(i18n);
const NOW = Date.parse('2026-10-05T12:00:00Z');

const plan = (id: string, status: MaintenancePlanView['status']) =>
  ({
    id,
    name: `Plan ${id}`,
    isEnabled: true,
    status,
    leading: null,
  }) as unknown as MaintenancePlanView;

const calm: AttentionInput = {
  now: NOW,
  lastSeen: new Date(NOW - 60_000).toISOString(),
  plans: [plan('ok', 'OK')],
  unreadAlerts: 0,
  drains: 0,
};

describe('buildAttention', () => {
  it('says nothing when all is well', () => {
    expect(buildAttention(calm, t)).toEqual([]);
  });

  it('names what is wrong, worst first, each pointing at its tab', () => {
    const items = buildAttention(
      {
        ...calm,
        lastSeen: new Date(NOW - 3 * 3_600_000).toISOString(),
        plans: [plan('soon', 'DUE_SOON'), plan('late', 'OVERDUE')],
        unreadAlerts: 2,
        drains: 1,
      },
      t
    );
    expect(items.map((item) => [item.tone, item.tab])).toEqual([
      ['error', 'device'],
      ['error', 'maintenance'],
      ['error', 'fuel'],
      ['warning', 'maintenance'],
      ['warning', 'events'],
    ]);
    expect(items[0].text).toBe('No contact for 3 h');
    expect(items[1].text).toContain('Plan late');
  });

  it('counts the plans past the second instead of naming them', () => {
    const plans = ['a', 'b', 'c', 'd'].map((id) => plan(id, 'DUE_SOON'));
    const items = buildAttention({ ...calm, plans }, t);
    expect(items.map((item) => item.key)).toEqual(['plan-a', 'plan-b', 'plans-more']);
    expect(items[2].text).toBe('2 more maintenance plans');
  });

  it('ignores a disabled plan and a vehicle with no fuel', () => {
    const off = { ...plan('off', 'OVERDUE'), isEnabled: false };
    expect(buildAttention({ ...calm, plans: [off], drains: null }, t)).toEqual([]);
  });
});

describe('AttentionStrip', () => {
  it('is absent when there is nothing to say', () => {
    const { container } = render(<AttentionStrip items={[]} onOpen={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('opens the tab an item points at', () => {
    const onOpen = vi.fn();
    render(
      <AttentionStrip
        items={[{ key: 'alerts', tone: 'warning', text: '2 unread alerts', tab: 'events' }]}
        onOpen={onOpen}
      />
    );
    expect(screen.getByRole('region', { name: 'Needs attention' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /2 unread alerts/ }));
    expect(onOpen).toHaveBeenCalledWith('events');
  });
});
