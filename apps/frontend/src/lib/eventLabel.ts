import { EventTypeLabels } from '@routly/shared';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * What an event type is called, decided once.
 *
 * The same story as `eventAppearance.ts`, one layer up: there were three
 * answers and they disagreed. The fleet table and the vehicle timeline read
 * `EventTypeLabels` from `@routly/shared` — English, Title Case, and the API's
 * name for the type rather than this interface's. The trip playback map
 * title-cased the raw constant itself. The report preview replaced the
 * underscores and left the rest, so `HARSH_BRAKING` reached the reader as
 * "HARSH BRAKING". All three were English in an interface that opens in
 * Russian.
 *
 * The order here is the product's, not a fallback chain for its own sake. An
 * operator who names their own event type in the admin screens has said what
 * it should be called, so an API name always wins. Failing that, the
 * catalogue, which covers every type the calculators emit. Failing that, the
 * shared English label, and only then the constant itself — a reader seeing
 * `ENGINE_HOURS` is a bug, but it is a smaller one than an empty cell.
 */
export function useEventTypeLabel(): (type: string, apiName?: string | null) => string {
  const { t, i18n } = useTranslation();

  return useCallback(
    (type: string, apiName?: string | null) => {
      if (apiName) return apiName;
      const key = `events.types.${type}`;
      // `t` is key-checked against the catalogue, and this key is built at
      // runtime; the cast names a real key so the check still has a shape to
      // verify. `exists` is what decides, not the cast.
      if (i18n.exists(key)) return t(key as 'events.types.TRIP_START');
      return EventTypeLabels[type] ?? type;
    },
    [t, i18n]
  );
}
