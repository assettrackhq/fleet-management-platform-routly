import tokensJson from '@routly/tokens/tokens.json';
import { describe, expect, it } from 'vitest';
import { STATE_TOKENS, stateBadgeClass, stateTokenHex } from '../stateAppearance';

describe('stateAppearance', () => {
  it('offers only tokens that exist, so the preview cannot name a missing one', () => {
    const light = tokensJson.light as Record<string, string>;
    for (const token of STATE_TOKENS) {
      const key = token === 'muted' ? 'muted-foreground' : token;
      expect(light[key], token).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('badges every offered token with literal classes', () => {
    for (const token of STATE_TOKENS) {
      const badge = stateBadgeClass(token);
      expect(badge).not.toContain('${');
      expect(badge).toMatch(/bg-\S+ text-\S+/);
    }
    expect(stateBadgeClass(null)).toBe('bg-secondary text-muted-foreground');
    expect(stateBadgeClass('not-a-token')).toBe('bg-secondary text-muted-foreground');
  });

  it('resolves marker hexes from the light theme', () => {
    expect(stateTokenHex('event-green')).toBe(
      (tokensJson.light as Record<string, string>)['event-green']
    );
    expect(stateTokenHex('muted')).toBe(
      (tokensJson.light as Record<string, string>)['muted-foreground']
    );
    expect(stateTokenHex(null)).toMatch(/^#[0-9a-f]{6}$/);
  });
});
