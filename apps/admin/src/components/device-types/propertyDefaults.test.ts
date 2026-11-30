import { describe, expect, it } from 'vitest';
import { defaultText, parseDefault } from './propertyDefaults';

describe('a property default as the editor types it', () => {
  it('types a default by the property type, and leaves a wrong one for the server', () => {
    expect(parseDefault('number', '30')).toBe(30);
    expect(parseDefault('number', 'often')).toBe('often');
    expect(parseDefault('boolean', 'false')).toBe(false);
    expect(parseDefault('enum', 'eco')).toBe('eco');
  });

  it('sends no default for an empty field or a secret', () => {
    expect(parseDefault('string', '')).toBeUndefined();
    expect(parseDefault('secret', '1234')).toBeUndefined();
  });

  it('shows a stored default as text', () => {
    expect(defaultText({ key: 'p', label: 'P', type: 'number', required: false, default: 0 })).toBe(
      '0'
    );
  });
});
