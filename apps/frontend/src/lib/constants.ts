export const STALE_SHORT_MS = 30 * 1000;
export const STALE_MEDIUM_MS = 60 * 1000;
export const STALE_FAST_MS = 10 * 1000;

export const DEFAULT_PAGE_SIZE = 25;

export const SEARCH_DEBOUNCE_MS = 300;
export const SEARCH_MIN_LENGTH = 3;

export const MS_PER_DAY = 86_400_000;

/** Always one decimal: a score or a rate reads `12.0`, a column lines up. */
export const ONE_DECIMAL = { minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;
/** At most one decimal: a whole number of litres stays `12`, not `12.0`. */
export const UP_TO_ONE_DECIMAL = { maximumFractionDigits: 1 } as const;
export const WHOLE = { maximumFractionDigits: 0 } as const;

export const GEOCODER_URL = 'https://nominatim.openstreetmap.org/search';
export const GEOCODER_LIMIT = 5;
