import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecordTimeline } from '@/components/records/detail/RecordTimeline';
import { item, resetTimeline, timeline } from './recordTimeline.support';

vi.mock(
  '@/hooks/useRecordTimeline',
  async () => (await import('./recordTimeline.support')).timelineHookMock
);
vi.mock('react-i18next', async () => (await import('./recordTimeline.support')).i18nMock);

beforeEach(resetTimeline);

function renderTimeline() {
  return render(<RecordTimeline type="trip" id="trip-1" />);
}

describe('RecordTimeline', () => {
  it('names the actor once and says what changed in the catalogue words', () => {
    renderTimeline();
    expect(screen.getByText('Anna')).toBeInTheDocument();
    expect(screen.getByText('records.timelineUpdatedFields(tripType)')).toBeInTheDocument();
    expect(screen.queryByText('Anna updated tripType')).not.toBeInTheDocument();
  });
  it('renders a note as its own text', () => {
    renderTimeline();
    expect(screen.getByText('Customer called')).toBeInTheDocument();
  });
  it('names a creation after the record type, and an audit row with no diff', () => {
    timeline.pages = [
      {
        data: [
          {
            id: 'lifecycle:trip:trip-1',
            kind: 'lifecycle',
            at: '2026-10-07T05:00:00.000Z',
            actor: { type: 'SYSTEM', name: null },
            summary: 'Trip recorded',
          },
          item({ id: 'change:2', changes: undefined }),
        ],
        nextCursor: null,
      },
    ];
    renderTimeline();
    expect(screen.getByText('records.timelineCreatedTrip')).toBeInTheDocument();
    expect(screen.getByText('records.timelineChanged')).toBeInTheDocument();
  });
  it('draws a creation nobody made by hand with its record type’s icon, not a "?"', () => {
    timeline.pages = [
      {
        data: [
          {
            id: 'lifecycle:report-template:t1',
            kind: 'lifecycle',
            at: '2026-10-07T05:00:00.000Z',
            actor: { type: 'SYSTEM', name: null },
            summary: 'Report template created',
          },
        ],
        nextCursor: null,
      },
    ];
    const { container } = render(<RecordTimeline type="report-template" id="t1" />);
    expect(container.querySelector('svg.lucide-file-text')).toBeInTheDocument();
    expect(screen.queryByText('?')).not.toBeInTheDocument();
  });
  it('names a moment: both trip edges, and an activity with its severity', () => {
    timeline.pages = [
      {
        data: [
          {
            id: 'moment:trip-start:trip-1',
            kind: 'moment',
            at: '2026-10-07T06:00:00.000Z',
            actor: null,
            summary: 'Trip started',
            moment: 'trip-start',
          },
          {
            id: 'moment:activity:a1',
            kind: 'moment',
            at: '2026-10-07T06:30:00.000Z',
            actor: null,
            summary: 'harsh_braking (high)',
            moment: 'activity',
            activityType: 'harsh_braking',
            severity: 'HIGH',
          },
        ],
        nextCursor: null,
      },
    ];
    renderTimeline();
    expect(screen.getByText('records.timelineTripStarted')).toBeInTheDocument();
    expect(
      screen.getByText('records.timelineMomentActivity(harsh_braking|alerts.severity.HIGH)')
    ).toBeInTheDocument();
  });
  it('names a geofence entry and exit by the geofence', () => {
    timeline.pages = [
      {
        data: [
          {
            id: 'moment:geofence-enter:v1',
            kind: 'moment',
            at: '2026-10-07T06:40:00.000Z',
            actor: null,
            summary: 'Entered Depot',
            moment: 'geofence-enter',
            geofenceName: 'Depot',
          },
          {
            id: 'moment:geofence-exit:v1',
            kind: 'moment',
            at: '2026-10-07T07:10:00.000Z',
            actor: null,
            summary: 'Left a geofence',
            moment: 'geofence-exit',
          },
        ],
        nextCursor: null,
      },
    ];
    renderTimeline();
    expect(screen.getByText('records.timelineGeofenceEntered(Depot)')).toBeInTheDocument();
    expect(screen.getByText('records.timelineGeofenceLeftUnnamed')).toBeInTheDocument();
  });
});
