import { server } from '@routly/mocks/node';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test/utils';
import { TrackReplay } from '../TrackReplay';

vi.mock('../PlaybackMap', () => ({ PlaybackMap: () => <div /> }));

const track = ['08:00', '08:05', '08:10'].map((time, index) => ({
  timestamp: `2026-10-14T${time}:00.000Z`,
  lat: 52.2 + index / 100,
  lon: 21,
  speed: 40,
  course: 0,
}));

afterEach(() => vi.restoreAllMocks());

describe('replay at phone width', () => {
  it('keeps the inline preview free of playback controls and the events sheet', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    render(
      <TrackReplay
        vehicleId="v1"
        from={track[0].timestamp}
        to={track[2].timestamp}
        track={track}
        mobilePreview
      />,
      { wrapper: createWrapper() }
    );
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Resize sheet/ })).not.toBeInTheDocument();
  });

  it('has touch playback controls and seeks from the event sheet', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    server.use(
      http.get('*/v1/vehicles/:id/events', () =>
        HttpResponse.json({
          data: [
            {
              id: 'event-1',
              vehicleId: 'v1',
              type: 'HARSH_BRAKING',
              timestamp: track[1].timestamp,
            },
          ],
          pagination: { total: 1, page: 1, limit: 100, totalPages: 1 },
        })
      )
    );
    render(
      <TrackReplay
        vehicleId="v1"
        from={track[0].timestamp}
        to={track[2].timestamp}
        track={track}
        mobileFullscreen
      />,
      { wrapper: createWrapper() }
    );
    const controls = screen.getByRole('group', { name: 'Playback position' });
    const slider = within(controls).getByRole('slider', { name: 'Playback position' });
    fireEvent.change(slider, { target: { value: '2' } });
    expect(slider).toHaveValue('2');
    fireEvent.click(within(controls).getByRole('button', { name: 'Playback speed' }));
    expect(within(controls).getByRole('button', { name: 'Playback speed' })).toHaveTextContent(
      '2x'
    );
    fireEvent.click(within(controls).getByRole('button', { name: 'Play' }));
    expect(within(controls).getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    fireEvent.click(within(controls).getByRole('button', { name: 'Pause' }));
    const events = await screen.findByRole('region', { name: '1 event' });
    fireEvent.click(within(events).getByRole('button', { name: 'Resize sheet: 1 event' }));
    fireEvent.click(within(events).getByRole('button', { name: /braking/i }));
    expect(slider).toHaveValue('1');
    expect(controls.querySelector('time')).toHaveAttribute('dateTime', track[1].timestamp);
  });
});
