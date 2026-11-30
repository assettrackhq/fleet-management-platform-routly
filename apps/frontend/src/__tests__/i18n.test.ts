/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { EventTypeLabels } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { en } from '@/i18n/locales/en';
import { ru } from '@/i18n/locales/ru';

/**
 * The catalogue, and the two ways a string escapes it.
 *
 * `en` is annotated `Translations`, so TypeScript already fails a key that ru
 * has and en does not. It does not fail the other direction: the locales are
 * assembled by spreading nine modules each, and a spread carries no excess
 * property check, so a key added to `en/trips.ts` alone compiles and then
 * renders as a raw key the moment anything asks for it.
 *
 * The rest is about strings that never reached the catalogue at all. Both
 * cases below were real: `MultiSelectCombobox` defaulted three props to
 * English in a Russian-first interface, and a trip's start pin carried the
 * source of a translation call — `{t('trips.start')}` inside a template
 * literal — which the map printed to the reader verbatim.
 */

type Leaves = Record<string, string>;

function flatten(value: unknown, prefix = '', out: Leaves = {}): Leaves {
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === 'object') flatten(child, path, out);
    else out[path] = String(child);
  }
  return out;
}

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      if (entry !== 'locales' && entry !== '__tests__') sourceFiles(path, out);
    } else if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry)) {
      out.push(path);
    }
  }
  return out;
}

/** True when `{t(` appears at a point where the file is inside a string. */
function hasInterpolationInsideString(text: string): boolean {
  // `quote` is the delimiter currently open; `depth` counts the `${ }` inside
  // a template, where the language is code again and quotes reopen.
  let quote: '"' | "'" | '`' | null = null;
  let depth = 0;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '\\') {
      i += 1;
      continue;
    }
    if (quote === null) {
      if (char === '"' || char === "'" || char === '`') quote = char;
      else if (char === '}' && depth > 0) {
        depth -= 1;
        quote = '`';
      }
      continue;
    }
    if (quote === '`' && char === '$' && text[i + 1] === '{') {
      depth += 1;
      quote = null;
      i += 1;
      continue;
    }
    if (char === quote) {
      quote = null;
      continue;
    }
    if (char === '\n' && quote !== '`') {
      quote = null;
      continue;
    }
    if (char === '{' && /^\{\s*t\(/.test(text.slice(i, i + 8))) return true;
  }
  return false;
}

const SRC = resolve(process.cwd(), 'src');
const sources = sourceFiles(SRC).map((path) => ({ path, text: readFileSync(path, 'utf8') }));

describe('the translation catalogue', () => {
  it('carries the same keys in both languages', () => {
    const [enKeys, ruKeys] = [flatten(en), flatten(ru)].map((leaves) => Object.keys(leaves).sort());
    expect(enKeys).toEqual(ruKeys);
  });

  it('names every event type the API can send', () => {
    // `EventTypeLabels` is the API's own list, and the backend's vocabulary
    // test already fails if a type is missing from it. This is the other half:
    // a type the calculators emit must be a word in both languages, or the
    // fleet table prints `GEOFENCE_DWELL_MIN` at the reader.
    const [enLeaves, ruLeaves] = [flatten(en), flatten(ru)];
    const missing = Object.keys(EventTypeLabels).filter(
      (type) => !(`events.types.${type}` in enLeaves) || !(`events.types.${type}` in ruLeaves)
    );
    expect(missing).toEqual([]);
  });

  it('interpolates the same values in both languages', () => {
    // A `{{duration}}` mistyped in one language renders as those characters.
    // Type-check cannot see it: both leaves are strings.
    const [enLeaves, ruLeaves] = [flatten(en), flatten(ru)];
    const placeholders = (value: string) =>
      (value.match(/\{\{\s*([\w.]+)/g) ?? []).map((m) => m.replace(/\{\{\s*/, '')).sort();
    const mismatched = Object.keys(ruLeaves)
      .filter(
        (key) => placeholders(ruLeaves[key]).join() !== placeholders(enLeaves[key] ?? '').join()
      )
      .map(
        (key) => `${key}: ru=${placeholders(ruLeaves[key])} en=${placeholders(enLeaves[key] ?? '')}`
      );
    expect(mismatched).toEqual([]);
  });

  it('leaves no Russian text in the English catalogue', () => {
    const cyrillic = Object.entries(flatten(en)).filter(([, value]) => /[а-яё]/i.test(value));
    expect(cyrillic).toEqual([]);
  });
});

describe('strings outside the catalogue', () => {
  it('never writes a translation call into a string literal', () => {
    // `{t('a.b')}` is JSX. Inside quotes or backticks it is just characters,
    // and the reader gets the characters. A regex cannot tell the two apart —
    // `className="x">{t('y')}` is ordinary — so this walks the quote state.
    const offenders = sources
      .filter(({ text }) => hasInterpolationInsideString(text))
      .map(({ path }) => path.slice(SRC.length + 1));
    expect(offenders).toEqual([]);
  });

  it('builds map popups as DOM rather than as HTML', () => {
    // `setHTML` renders whatever the geocoder returned as markup, and a popup
    // string is also a place a UI string hides from the catalogue.
    const offenders = sources
      .filter(({ text }) => /\.setHTML\(/.test(text))
      .map(({ path }) => path.slice(SRC.length + 1));
    expect(offenders).toEqual([]);
  });
});
