import { describe, expect, it } from 'vitest';
import {
  criterionColorVar,
  normalizeLost,
  sortSlugsByCostDesc,
  topImpact,
  withStableColors,
} from '@/components/scoring/scoreMath';

const cells = {
  speeding: { count: 12, amount: 3.1, cost: 7.4 },
  'harsh-braking': { count: 4, amount: 0.4, cost: 1.8 },
};

describe('withStableColors', () => {
  const meta = [
    { slug: 'speeding', name: 'Speeding', colorIndex: 0 },
    { slug: 'harsh-braking', name: 'Harsh braking', colorIndex: 2 },
  ];

  it('keeps the unfiltered colour when a filtered summary renumbers it', () => {
    const filtered = [{ slug: 'harsh-braking', name: 'harsh-braking', colorIndex: 0, share: 1 }];
    expect(withStableColors(filtered, meta)).toEqual([
      { slug: 'harsh-braking', name: 'Harsh braking', colorIndex: 2, share: 1 },
    ]);
  });

  it('passes the list through while the meta is still loading', () => {
    const list = [{ slug: 'x', name: 'X', colorIndex: 4 }];
    expect(withStableColors(list, undefined)).toEqual(list);
  });
});

describe('criterionColorVar', () => {
  it('maps a colour index to a themed event token, wrapping past the palette', () => {
    expect(criterionColorVar(0)).toBe('var(--event-blue)');
    expect(criterionColorVar(11)).toBe('var(--event-blue)');
    expect(criterionColorVar(-1)).toBe('var(--event-sky)');
  });
});

describe('sortSlugsByCostDesc', () => {
  it('orders criterion columns by descending cost', () => {
    expect(sortSlugsByCostDesc(cells)).toEqual(['speeding', 'harsh-braking']);
  });
});

describe('normalizeLost', () => {
  it('leaves a stack under 100 points alone', () => {
    const lost = { speeding: 30, idle: 20 };
    expect(normalizeLost(lost)).toEqual(lost);
  });

  it('scales an overshooting stack down to exactly 100', () => {
    const scaled = normalizeLost({ a: 90, b: 60 });
    expect(scaled.a + scaled.b).toBeCloseTo(100);
    expect(scaled.a / scaled.b).toBeCloseTo(90 / 60);
  });
});

describe('topImpact', () => {
  const criteria = [0, 1, 2, 3, 4, 5, 6].map((i) => ({
    slug: `c${i}`,
    name: `C${i}`,
    criterion: 'sensor',
    colorIndex: i,
    share: 0.3 - i * 0.04,
  }));

  it('keeps the top five and aggregates the rest into Other', () => {
    const { slices, otherShare } = topImpact(criteria);
    expect(slices).toHaveLength(5);
    expect(slices.map((s) => s.slug)).toEqual(['c0', 'c1', 'c2', 'c3', 'c4']);
    expect(otherShare).toBeCloseTo(0.1 + 0.06);
    expect(slices.reduce((sum, s) => sum + s.share, 0) + otherShare).toBeCloseTo(
      criteria.reduce((sum, c) => sum + c.share, 0)
    );
  });
});
