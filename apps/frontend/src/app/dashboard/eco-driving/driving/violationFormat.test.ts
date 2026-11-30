// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { formatMagnitude, unitForCriterion } from '@/lib/violationFormat';

describe('unitForCriterion', () => {
  it('uses km/h for speeding and g for harsh manoeuvres', () => {
    expect(unitForCriterion('speeding')).toBe('km/h');
    expect(unitForCriterion('harsh-braking')).toBe('g');
    expect(unitForCriterion('harsh-acceleration')).toBe('g');
    expect(unitForCriterion('harsh-cornering')).toBe('g');
  });

  it('returns an empty unit for unknown criteria rather than guessing', () => {
    expect(unitForCriterion('mystery')).toBe('');
  });
});

describe('formatMagnitude', () => {
  it('joins the value and the derived unit', () => {
    expect(formatMagnitude({ criterion: { slug: 'speeding', name: 'S' }, value: 23.44 })).toBe(
      '23.4 km/h'
    );
  });
});
