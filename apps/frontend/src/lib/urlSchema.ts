/** What one search parameter reads as: the value, or `undefined` for the default. */
type UrlParser<T> = (raw: unknown) => T | undefined;

const asString: UrlParser<string> = (raw) => (typeof raw === 'string' ? raw : undefined);
// `Number(raw)` on purpose: a JSON-parsed search value can already be a number
// or a boolean, and `Number('')` and `Number(null)` are 0 as they always were.
const asNumber = (raw: unknown, min: number, whole: boolean): number | undefined => {
  if (raw === undefined) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n >= min && (!whole || Number.isInteger(n)) ? n : undefined;
};

/**
 * The field types a route's `validateSearch` is built from.
 *
 * Every one of them reads a bad value as `undefined`, so a hand-edited or
 * truncated link degrades to the default instead of throwing a route error at
 * somebody who only wanted to look at a fleet. A URL is untrusted input like
 * any other.
 *
 * These are plain functions, not a schema library: zod was in the first-paint
 * download for nothing else (#440).
 */
export const urlField = {
  text: (): UrlParser<string> => asString,
  /** A bounded enum — anything outside the set falls back to the default. */
  oneOf: <const V extends readonly [string, ...string[]]>(values: V): UrlParser<V[number]> => {
    return (raw) => values.find((value) => value === raw);
  },
  /**
   * A bounded enum that also reads yesterday's words. Renamed values keep
   * opening the right screen: an old link or a stored preference naming a
   * retired value lands on its replacement, and anything else still falls
   * back to the default.
   */
  renamed: <const V extends readonly [string, ...string[]]>(
    values: V,
    retired: Record<string, V[number]>
  ): UrlParser<V[number]> => {
    return (raw) => {
      const word = typeof raw === 'string' && raw in retired ? retired[raw] : raw;
      return values.find((value) => value === word);
    };
  },
  /** 1-based, because every page number in this product is. */
  page: (): UrlParser<number> => (raw) => asNumber(raw, 1, true),
  count: (): UrlParser<number> => (raw) => asNumber(raw, 0, false),
  /* Not `Boolean(raw)`: `Boolean('false')` is true — so `?suddenOnly=false` in a
     pasted link would turn the filter on. Only the two words mean anything;
     everything else is "unset". */
  flag: (): UrlParser<boolean> => (raw) =>
    raw === true || raw === 'true' ? true : raw === false || raw === 'false' ? false : undefined,
  /** A comma-joined multi-select; `parseList` turns it back into an array. */
  list: (): UrlParser<string> => asString,
  /** `YYYY-MM-DD`. Stored as written so a link reads as a date. */
  date: (): UrlParser<string> => (raw) =>
    typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : undefined,
} as const;

type Shape = Record<string, UrlParser<unknown>>;
type Parsed<S extends Shape> = { [K in keyof S]?: NonNullable<ReturnType<S[K]>> | undefined };

/** Builds the `validateSearch` a route hands the router; unknown keys are dropped. */
export function searchSchema<S extends Shape>(shape: S) {
  return (raw: Record<string, unknown>): Parsed<S> => {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(shape)) {
      const value = shape[key]?.(raw[key]);
      if (value !== undefined) out[key] = value;
    }
    return out as Parsed<S>;
  };
}
