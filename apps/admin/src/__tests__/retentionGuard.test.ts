import { describe, expect, it } from 'vitest';
import { canPrune, formatPruneConfirm, formatPruneResult } from '@/lib/retentionGuard';

/**
 * The guards around the one button in the console that deletes customer
 * history. Each way the button stays shut — pruning off, nothing expired, a
 * run already in flight — is a row here, because an untested destructive
 * action is how history gets deleted by accident.
 */
describe('canPrune', () => {
  it('opens only when pruning is on, rows expired, and nothing running', () => {
    expect(canPrune(true, 12, false)).toBe(true);
  });

  it('stays shut when the server has pruning off', () => {
    expect(canPrune(false, 12, false)).toBe(false);
  });

  it('stays shut when nothing has expired', () => {
    expect(canPrune(true, 0, false)).toBe(false);
  });

  it('stays shut while a run is in flight', () => {
    expect(canPrune(true, 12, true)).toBe(false);
  });
});

describe('prune copy', () => {
  it('names the row count in the confirm dialog', () => {
    expect(formatPruneConfirm(1094)).toContain('1,094');
  });

  it('names the deleted count on success', () => {
    expect(formatPruneResult(1094)).toBe('Deleted 1094 rows');
  });
});
