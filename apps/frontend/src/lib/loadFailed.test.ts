import { describe, expect, it } from 'vitest';
import { loadFailed } from './loadFailed';

describe('loadFailed', () => {
  it('is a failure when the request failed with nothing to show', () => {
    expect(loadFailed({ isError: true, data: undefined, isPlaceholderData: false })).toBe(true);
  });

  it('does not count rows held over from another page or filter', () => {
    expect(loadFailed({ isError: true, data: [1], isPlaceholderData: true })).toBe(true);
  });

  it('keeps the rows of an earlier answer when a refetch fails', () => {
    expect(loadFailed({ isError: true, data: [1], isPlaceholderData: false })).toBe(false);
  });

  it('is not a failure while the answer is an empty list', () => {
    expect(loadFailed({ isError: false, data: [], isPlaceholderData: false })).toBe(false);
  });
});
