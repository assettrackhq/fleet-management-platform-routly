import { server } from '@routly/mocks/node';
import { render, screen } from '@testing-library/react';
import { http } from 'msw';
import { beforeAll, describe, expect, it } from 'vitest';
import { createWrapper } from '@/test/utils';
import { TripScoreBlock } from './TripScoreBlock';

beforeAll(() => {
  // No shared handler serves the one-trip score yet; answer it like the route.
  server.use(
    http.get('*/v1/trips/:id/driving-score', () =>
      Response.json({
        tripId: 'trip-1',
        vehicleId: 'veh-1',
        driverId: null,
        distanceKm: 120.5,
        durationSec: 5400,
        violations: 2,
        cost: 1.8,
        score: 98,
        level: 'excellent',
        criteria: { speeding: { count: 2, amount: 30, cost: 1.8 } },
      })
    )
  );
});

describe('TripScoreBlock', () => {
  it('shows the trip score, violations and cost breakdown', async () => {
    render(<TripScoreBlock tripId="trip-1" />, { wrapper: createWrapper() });
    expect(await screen.findByText('Trip score')).toBeInTheDocument();
    expect(await screen.findByText('98')).toBeInTheDocument();
    // The name comes from the organisation's criteria list, not the raw slug.
    expect(await screen.findByText('Speeding')).toBeInTheDocument();
  });
});
