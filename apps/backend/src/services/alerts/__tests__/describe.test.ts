import { describe, expect, it } from 'vitest';
import { describeEvent } from '../describe.js';

describe('describeEvent harsh manoeuvres', () => {
  it('reads the raw harshValue sensor when gForce was never mapped', () => {
    expect(
      describeEvent({ type: 'HARSH_BRAKING', data: { harshValue: 1.234 } }, 'Truck').message
    ).toBe('Braked hard — 1.23 g');
  });

  it('prefers the normalised gForce', () => {
    expect(
      describeEvent({ type: 'HARSH_ACCELERATION', data: { gForce: 0.8, harshValue: 1.2 } }, 'Truck')
        .message
    ).toBe('Accelerated hard — 0.80 g');
  });

  it('says what happened with neither figure', () => {
    expect(describeEvent({ type: 'HARSH_CORNERING', data: {} }, 'Truck').message).toBe(
      'Cornered hard'
    );
  });
});

describe('describeEvent maintenance crossings', () => {
  it('names the plan and how far past due it is', () => {
    const described = describeEvent(
      {
        type: 'MAINTENANCE_OVERDUE',
        data: { planName: 'Oil change', leg: 'DISTANCE', amount: '1,200 km' },
      },
      'Truck 12'
    );
    expect(described.title).toBe('Service Overdue: Truck 12');
    expect(described.message).toBe('Oil change overdue by 1,200 km');
  });

  it('says how long is left on a due-soon one', () => {
    const described = describeEvent(
      { type: 'MAINTENANCE_DUE', data: { planName: 'Inspection', leg: 'TIME', amount: '3 days' } },
      'Van 4'
    );
    expect(described.title).toBe('Service Due: Van 4');
    expect(described.message).toBe('Inspection due in 3 days');
  });

  it('still says something without a leg', () => {
    expect(describeEvent({ type: 'MAINTENANCE_DUE', data: {} }, 'Van 4').message).toBe(
      'Service is due soon'
    );
  });
});
