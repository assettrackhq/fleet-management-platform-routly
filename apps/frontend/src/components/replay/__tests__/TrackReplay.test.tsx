import { server } from '@routly/mocks/node';
import { render, screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { createWrapper } from '@/test/utils';
import { TrackReplay } from '../TrackReplay';

const WINDOW = { from: '2026-10-14T08:00:00.000Z', to: '2026-10-14T08:20:00.000Z' };

function answerTrack(body: Record<string, unknown>) {
  server.use(
    http.get('*/v1/vehicles/:id/track', () =>
      HttpResponse.json({ vehicleId: 'veh-1', ...WINDOW, count: 0, limited: false, ...body })
    )
  );
}

// jsdom has no WebGL, so these stop short of the map: they are the states
// that must explain themselves instead of drawing one.
describe('TrackReplay without a route to draw', () => {
  it('explains an empty window instead of drawing a blank map', async () => {
    answerTrack({ points: [] });
    render(<TrackReplay vehicleId="veh-1" {...WINDOW} />, { wrapper: createWrapper() });
    expect(await screen.findByText('No track in this window')).toBeInTheDocument();
    expect(screen.getByText(/it was offline, or its tracker was off/)).toBeInTheDocument();
  });

  it('says so when the unit has no tracker', async () => {
    answerTrack({ points: [], message: 'Vehicle has no tracker' });
    render(<TrackReplay vehicleId="veh-1" {...WINDOW} />, { wrapper: createWrapper() });
    expect(await screen.findByText('No tracker linked')).toBeInTheDocument();
  });

  it('does not call a single point a route', () => {
    const point = { timestamp: WINDOW.from, lat: 59.3, lon: 18.1, speed: 0, course: 0 };
    render(<TrackReplay vehicleId="veh-1" {...WINDOW} track={[point]} />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByText('Only one position in this window')).toBeInTheDocument();
  });

  it('replays a vehicle standing still: many points on one spot are a track', async () => {
    answerTrack({
      points: ['08:00', '08:10', '08:20'].map((time) => ({
        timestamp: `2026-10-14T${time}:00.000Z`,
        lat: 59.3,
        lon: 18.1,
        speed: 0,
        course: null,
        ignition: 0,
      })),
    });
    const Wrapper = createWrapper();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <Wrapper>
        <ThemeProvider>
          <TrackReplay vehicleId="veh-1" {...WINDOW} />
        </ThemeProvider>
      </Wrapper>
    );
    // The player, not an explanation (jsdom's missing WebGL is the only note).
    expect(await screen.findByRole('button', { name: 'Play' })).toBeInTheDocument();
    expect(screen.queryByText('Only one position in this window')).not.toBeInTheDocument();
    expect(screen.queryByText('No track in this window')).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });
});

describe('TrackReplay where the map cannot start', () => {
  it('shows a note in the map’s place and keeps the controls', async () => {
    const silence = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const track = ['08:00', '08:05'].map((time, index) => ({
      timestamp: `2026-10-14T${time}:00.000Z`,
      lat: 59.3 + index / 100,
      lon: 18.1,
      speed: 40,
      course: 0,
    }));
    const Wrapper = createWrapper();
    render(
      <Wrapper>
        <ThemeProvider>
          <TrackReplay vehicleId="veh-1" {...WINDOW} track={track} />
        </ThemeProvider>
      </Wrapper>
    );
    // jsdom has no WebGL: MapLibre throws on construction, as it does on a
    // browser with WebGL switched off.
    expect(await screen.findByText('Map unavailable on this device')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
    silence.mockRestore();
  });
});
