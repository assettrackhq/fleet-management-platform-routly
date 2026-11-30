/**
 * The numbers the client and the server have to agree on.
 *
 * Each of these was written twice — once where the browser checks before
 * sending, once where the API checks on arrival. Two copies of a limit are fine
 * until one of them moves, and then the interface cheerfully accepts something
 * the server rejects, which the person sees as a form that failed for no reason.
 */

/**
 * How far apart a report's or a KPI card's two dates may be.
 *
 * Long ranges scan the whole telemetry table; ninety days is where that stops
 * being answerable inside a request.
 */
export const MAX_DATE_RANGE_DAYS = 90;

/**
 * How many days one page of a vehicle's raw message log may span.
 *
 * A tracker reporting every ten seconds sends 8,640 messages a day; a week is
 * the most a single request should be asked to look through. Longer ranges
 * are an export, not a page.
 */
export const MAX_MESSAGE_LOG_DAYS = 7;

/**
 * Roughly how many points a sensor chart gets, whatever its window: the
 * server widens the bucket until the window fits.
 */
export const MAX_SERIES_POINTS = 500;

/** Bucket widths a person reads without arithmetic, in seconds. */
const SERIES_STEPS = [
  10, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10_800, 21_600, 43_200, 86_400,
];

/**
 * The bucket a sensor chart over `windowMs` is drawn with: the narrowest
 * readable width that keeps it to about `MAX_SERIES_POINTS`. One asked for
 * narrower than that is widened rather than refused — the chart still draws,
 * and the answer says which width it used.
 */
export function seriesBucketSeconds(windowMs: number, asked?: number): number {
  const needed = Math.ceil(windowMs / 1000 / MAX_SERIES_POINTS);
  const floor =
    SERIES_STEPS.find((step) => step >= needed) ?? SERIES_STEPS[SERIES_STEPS.length - 1];
  return Math.max(asked ?? floor, floor);
}

/**
 * Largest organisation logo accepted, in bytes.
 *
 * It is stored and served inline, so it is on the critical path of every page
 * load — which is what keeps it this small rather than merely "an image".
 */
export const MAX_LOGO_BYTES = 500 * 1024;

/**
 * Image types accepted for a logo.
 *
 * SVG is deliberately absent. An SVG can carry a `<script>`, and served from
 * the app's own origin it would run as stored XSS. The upload handler has
 * refused it from the start; the picker in the interface went on offering it,
 * so the one type a person was most likely to have a logo in was also the one
 * guaranteed to be rejected on arrival.
 */
export const LOGO_MIME_TYPES = ['image/png', 'image/jpeg'] as const;
