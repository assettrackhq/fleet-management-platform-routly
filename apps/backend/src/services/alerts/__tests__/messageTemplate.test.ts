import { describe, expect, it } from 'vitest';
import { renderMessage } from '../messageTemplate.js';

describe('renderMessage', () => {
  it('fills the unit, the event and what the event carries', () => {
    const event = {
      id: 'e1',
      vehicleId: 'v1',
      type: 'SPEEDING_START',
      timestamp: new Date('2026-10-23T10:15:00Z'),
      lat: 59.33,
      lon: 18.06,
      data: { value: 112, driverName: 'Ann' },
    };

    expect(
      renderMessage(
        '{unit} ({driver}): {event}, {value} at {location}',
        event,
        'Truck 1',
        'Speeding'
      )
    ).toBe('Truck 1 (Ann): Speeding, 112 at 59.33000, 18.06000');
  });

  it('leaves what the event does not carry empty', () => {
    const event = { id: 'e1', vehicleId: 'v1', type: 'X', timestamp: new Date(0) };

    expect(renderMessage('[{driver}][{value}][{location}]', event, 'Truck 1', 'X')).toBe('[][][]');
  });
});
