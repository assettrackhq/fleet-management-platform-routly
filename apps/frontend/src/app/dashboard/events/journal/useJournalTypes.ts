import type { LucideIcon } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useEventTypes } from '@/hooks';
import { eventBadgeClass } from '@/lib/eventAppearance';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { stateBadgeClass } from '@/lib/stateAppearance';
import { stateIcon } from '@/lib/stateIcons';

/**
 * The calculators' interval types every fleet has, whether or not Event setup
 * lists them. Trips are offered too: the journal leaves them out until asked.
 */
const SYSTEM_TYPES = [
  'parking',
  'stop',
  'idle',
  'speeding',
  'geofence-visit',
  'offline',
  'trip',
] as const;

export interface JournalTypeOption {
  value: string;
  label: string;
  group: 'setup' | 'system';
}

interface TypeDisplay {
  label: string;
  badgeClass: string;
  Icon: LucideIcon | null;
}

interface StoredDisplay {
  color?: unknown;
  icon?: unknown;
}

/**
 * What a journal type is called and how its chip looks: Event setup's name,
 * colour and icon (with the organisation's own display merged in by the
 * API) where the type is configured there; the interval catalogue and the
 * built-in event palette for the rest.
 */
export function useJournalTypes() {
  const { t, i18n } = useTranslation();
  const eventLabel = useEventTypeLabel();
  const { data } = useEventTypes({});

  const configured = useMemo(
    () => new Map((data?.data ?? []).map((type) => [type.slug, type])),
    [data?.data]
  );

  const label = useCallback(
    (type: string) => {
      const config = configured.get(type);
      if (config?.name) return config.name;
      const key = `events.activities.${type}`;
      if (i18n.exists(key)) return t(key as 'events.activities.trip');
      return eventLabel(type);
    },
    [configured, eventLabel, i18n, t]
  );

  const display = useCallback(
    (type: string): TypeDisplay => {
      const stored = (configured.get(type)?.displayConfig ?? {}) as StoredDisplay;
      const color = typeof stored.color === 'string' ? stored.color : null;
      return {
        label: label(type),
        badgeClass: color ? stateBadgeClass(color) : eventBadgeClass(type),
        Icon: stateIcon(typeof stored.icon === 'string' ? stored.icon : null),
      };
    },
    [configured, label]
  );

  const options = useMemo((): JournalTypeOption[] => {
    const setup = [...configured.values()].map((type) => ({
      value: type.slug,
      label: type.name,
      group: 'setup' as const,
    }));
    const system = SYSTEM_TYPES.filter((slug) => !configured.has(slug)).map((slug) => ({
      value: slug,
      label: label(slug),
      group: 'system' as const,
    }));
    return [...setup, ...system];
  }, [configured, label]);

  return useMemo(() => ({ label, display, options }), [label, display, options]);
}

export type JournalTypes = ReturnType<typeof useJournalTypes>;
