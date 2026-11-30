/**
 * The words of an alert, written by whoever configures the event type.
 *
 * A template is plain text with `{placeholder}` markers. One renderer serves
 * the backend, which fills them from the event, and the action editor, which
 * previews the text with sample values, so the two cannot disagree about what
 * a marker means.
 */
export const ALERT_MESSAGE_PLACEHOLDERS = [
  'unit',
  'driver',
  'value',
  'location',
  'time',
  'event',
] as const;

export type AlertMessagePlaceholder = (typeof ALERT_MESSAGE_PLACEHOLDERS)[number];

export type AlertMessageValues = Record<AlertMessagePlaceholder, string>;

/**
 * Fill the known markers. An unknown marker is left as written: a typo is
 * visible in the alert and in the preview rather than silently erased.
 */
export function renderAlertMessage(template: string, values: AlertMessageValues): string {
  return template.replace(/\{(\w+)\}/g, (marker, name: string) =>
    (ALERT_MESSAGE_PLACEHOLDERS as readonly string[]).includes(name)
      ? values[name as AlertMessagePlaceholder]
      : marker
  );
}
