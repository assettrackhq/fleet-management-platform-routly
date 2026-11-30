import { describe, expect, it } from 'vitest';
import { changeBetween, formatChange } from './change';

/**
 * The chip these decide is on every reporting figure in the app, and the one
 * thing it must never do is call a rise good because it is a rise.
 */
describe('changeBetween', () => {
  it('says nothing when there is nothing to compare against', () => {
    expect(changeBetween(100, null).kind).toBe('unknown');
    expect(changeBetween(null, 100).kind).toBe('unknown');
    expect(changeBetween(100, undefined).kind).toBe('unknown');
    // Everything is infinitely more than nothing, which is not a percentage.
    expect(changeBetween(100, 0).kind).toBe('unknown');
  });

  it('treats a move of under a point as no move', () => {
    expect(changeBetween(1000, 1005).kind).toBe('unchanged');
    expect(changeBetween(1000, 1000).kind).toBe('unchanged');
    expect(changeBetween(1000, 989).kind).toBe('moved');
  });

  it('reads a rise as bad news for what is consumed', () => {
    const change = changeBetween(120, 100);
    expect(change).toMatchObject({ kind: 'moved', isUp: true, isGood: false });
    expect((change as { percent: number }).percent).toBeCloseTo(20);
  });

  it('reads the same rise as good news for a score', () => {
    expect(changeBetween(120, 100, true)).toMatchObject({ isUp: true, isGood: true });
  });

  it('reads a fall the other way round for each', () => {
    expect(changeBetween(80, 100)).toMatchObject({ isUp: false, isGood: true });
    expect(changeBetween(80, 100, true)).toMatchObject({ isUp: false, isGood: false });
  });

  it('handles a negative baseline without inverting the direction', () => {
    // A figure that was below zero and is now less so has still gone up.
    expect(changeBetween(-5, -10)).toMatchObject({ isUp: true });
  });
});

describe('formatChange', () => {
  it('keeps a decimal only while it says something', () => {
    expect(formatChange(4.23)).toBe('+4.2%');
    expect(formatChange(42.3)).toBe('+42%');
  });

  it('signs a fall with a minus that is not a hyphen', () => {
    expect(formatChange(-12)).toBe('−12%');
  });

  // A fleet's first full week, measured against a week it barely existed in.
  // "+844%" reads as a finding; "×9.4" reads as what it is.
  it('says a runaway rise as a multiple rather than four significant figures', () => {
    expect(formatChange(844)).toBe('×9.4');
    expect(formatChange(400)).toBe('×5.0');
  });

  it('still uses a percentage just below that', () => {
    expect(formatChange(399)).toBe('+399%');
  });

  // A fall stops at −100%, so it can never need the other form.
  it('leaves falls as percentages', () => {
    expect(formatChange(-95)).toBe('−95%');
  });
});
