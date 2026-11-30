import type { PropertyDef } from '@/hooks/useDeviceTypes';

/** The default as the input shows it; typed back by `parseDefault` on save. */
export function defaultText(def: PropertyDef): string {
  return def.default === null || def.default === undefined ? '' : String(def.default);
}

/** A typed default from the input, or undefined for none. A wrong one goes as typed, for the server to refuse. */
export function parseDefault(type: PropertyDef['type'], text: string): PropertyDef['default'] {
  if (text === '' || type === 'secret') return undefined;
  if (type === 'number') return Number.isNaN(Number(text)) ? text : Number(text);
  if (type === 'boolean') return text === 'true' ? true : text === 'false' ? false : text;
  return text;
}
