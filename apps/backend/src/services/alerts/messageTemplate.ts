import { renderAlertMessage } from '@routly/shared';
import type { MatchableEvent } from './matching.js';

const text = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : '';

/**
 * The action's own sentence for this event. `event` is the generated title,
 * which already names the event type the way the alert list does; the driver
 * and the measured value are what the event carries, empty when it carries
 * none.
 */
export function renderMessage(
  template: string,
  event: MatchableEvent,
  unit: string,
  eventTitle: string
): string {
  const data = event.data ?? {};
  const hasPosition = event.lat != null && event.lon != null;
  return renderAlertMessage(template, {
    unit,
    driver: text(data.driverName),
    value: text(data.value),
    location: hasPosition ? `${event.lat!.toFixed(5)}, ${event.lon!.toFixed(5)}` : '',
    time: event.timestamp.toISOString(),
    event: eventTitle,
  });
}
