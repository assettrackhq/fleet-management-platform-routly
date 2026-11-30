import { describe, expect, it } from 'vitest';
import { renderAlertMessage } from '../alertMessage.js';

const values = {
  unit: 'Truck 1',
  driver: 'Ann',
  value: '92 km/h',
  location: '59.33, 18.07',
  time: '10:15',
  event: 'Speeding',
};

describe('renderAlertMessage', () => {
  it('fills every known marker, repeats included', () => {
    expect(renderAlertMessage('{unit}: {event} at {value} ({unit})', values)).toBe(
      'Truck 1: Speeding at 92 km/h (Truck 1)'
    );
  });

  it('leaves an unknown marker as written', () => {
    expect(renderAlertMessage('{unit} {colour}', values)).toBe('Truck 1 {colour}');
  });
});
