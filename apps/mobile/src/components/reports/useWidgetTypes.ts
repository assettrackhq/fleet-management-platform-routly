import { useCallback, useEffect, useState } from 'react';
import { preferencesStorage } from '@/lib/storage';

/**
 * Which counts the Reports screen shows, by event type.
 *
 * This lived in the settings store, which is why every keystroke in settings
 * re-rendered the reports grid and why a screen filter was persisted as a
 * device preference. It is UI state — the architecture keeps those in React —
 * owned by the Reports screen and passed to the card and the picker as props.
 * The selection is still remembered across launches, under its own key rather
 * than inside the preferences blob.
 */

const STORAGE_KEY = 'report_widget_types';

/**
 * What a fleet manager opens the app to check, until they say otherwise:
 * the three things that cost money and the one that is theft.
 */
const DEFAULT_WIDGET_TYPES = ['SPEEDING_END', 'HARSH_BRAKING', 'IDLE_END', 'FUEL_DRAIN'];

export function useWidgetTypes() {
  const [widgetTypes, setWidgetTypesState] = useState<string[]>(DEFAULT_WIDGET_TYPES);

  useEffect(() => {
    let isCurrent = true;
    void preferencesStorage.get<string[]>(STORAGE_KEY).then((cached) => {
      if (isCurrent && Array.isArray(cached)) setWidgetTypesState(cached);
    });
    return () => {
      isCurrent = false;
    };
  }, []);

  const setWidgetTypes = useCallback((types: string[]) => {
    setWidgetTypesState(types);
    void preferencesStorage.set(STORAGE_KEY, types);
  }, []);

  return { widgetTypes, setWidgetTypes };
}
