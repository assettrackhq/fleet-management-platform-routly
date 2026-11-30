import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createWrapper } from '@/test/utils';
import { ReportTypeSelector } from './ReportTypeSelector';

describe('ReportTypeSelector', () => {
  it('offers the driving families next to objects and events', () => {
    const { container } = render(<ReportTypeSelector value="OBJECTS" onChange={() => {}} />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByText('Driving score')).toBeInTheDocument();
    expect(screen.getByText('Violations')).toBeInTheDocument();
    expect(screen.getByText('Maintenance')).toBeInTheDocument();
    expect(container.querySelector('input[value="DRIVING_SCORE"]')).not.toBeNull();
    expect(container.querySelector('input[value="VIOLATIONS"]')).not.toBeNull();
    expect(container.querySelector('input[value="MAINTENANCE"]')).not.toBeNull();
  });
});
