import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MapLegend } from '../MapLegend';

describe('MapLegend fallback', () => {
  it('names the four statuses in the UI language, with dots that follow the theme', () => {
    render(<MapLegend />);

    for (const [label, tone] of [
      ['Moving', 'text-status-moving'],
      ['Idle', 'text-status-idle'],
      ['Stopped', 'text-status-parked'],
      ['Offline', 'text-status-offline'],
    ]) {
      const dot = screen.getByText(label).querySelector('span');
      expect(dot).toHaveClass('bg-current', tone);
      expect(dot?.getAttribute('style')).toBeNull();
    }
  });
});
