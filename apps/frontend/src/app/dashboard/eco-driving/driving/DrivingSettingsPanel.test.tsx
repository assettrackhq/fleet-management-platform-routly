// The demo backend this screen fetches from; see vitest.setup.ts.
import '@routly/mocks/node';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createWrapper } from '@/test/utils';
import { DrivingSettingsPanel } from './DrivingSettingsPanel';

describe('DrivingSettingsPanel', () => {
  it('renders metric, bands and apply controls once loaded', async () => {
    render(<DrivingSettingsPanel open onClose={() => {}} />, { wrapper: createWrapper() });
    expect(await screen.findByText('Scoring settings')).toBeInTheDocument();
    expect(await screen.findByLabelText('Metric')).toBeInTheDocument();
    expect(await screen.findByText('Level bands')).toBeInTheDocument();
    expect(await screen.findByText('Apply')).toBeInTheDocument();
  });

  it('renders nothing when closed', () => {
    const { container } = render(<DrivingSettingsPanel open={false} onClose={() => {}} />, {
      wrapper: createWrapper(),
    });
    expect(container).toBeEmptyDOMElement();
  });
});
