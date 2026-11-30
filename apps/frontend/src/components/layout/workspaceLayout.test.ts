import { describe, expect, it } from 'vitest';
import { arrange, placeAt } from './workspaceLayout';

const entries = ['/a', '/b', '/c', '/d'].map((to) => ({ to }));
const routes = (list: { to: string }[]) => list.map((entry) => entry.to);

describe('arranging the workspace', () => {
  it('keeps the product order when nothing was arranged', () => {
    const { shown, hidden } = arrange(entries, { order: [], hidden: [] });
    expect(routes(shown)).toEqual(['/a', '/b', '/c', '/d']);
    expect(hidden).toEqual([]);
  });

  it('follows the saved order and puts an entry it never saw at the end', () => {
    const { shown } = arrange(entries, { order: ['/c', '/a', '/b'], hidden: [] });
    expect(routes(shown)).toEqual(['/c', '/a', '/b', '/d']);
  });

  it('takes hidden entries out of the rail and keeps them listed', () => {
    const { shown, hidden } = arrange(entries, { order: [], hidden: ['/b'] });
    expect(routes(shown)).toEqual(['/a', '/c', '/d']);
    expect(routes(hidden)).toEqual(['/b']);
  });

  it('ignores a saved route the person can no longer see', () => {
    const { shown } = arrange(entries, { order: ['/gone', '/d'], hidden: ['/gone'] });
    expect(routes(shown)).toEqual(['/d', '/a', '/b', '/c']);
  });
});

describe('placing an entry', () => {
  it('moves an entry to a new index', () => {
    expect(placeAt(['/a', '/b', '/c'], '/c', 0)).toEqual(['/c', '/a', '/b']);
    expect(placeAt(['/a', '/b', '/c'], '/a', 2)).toEqual(['/b', '/c', '/a']);
  });

  it('clamps an index past either end', () => {
    expect(placeAt(['/a', '/b'], '/a', -1)).toEqual(['/a', '/b']);
    expect(placeAt(['/a', '/b'], '/a', 9)).toEqual(['/b', '/a']);
  });
});
