import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Checkbox, Skeleton } from '@/components/ui';
import { useEventTypes } from '@/hooks/useEventTypes';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { FALLBACK_EVENT_TYPES } from '../catalog';
import type { EventType, EventTypeOption } from '../types';
import { mapEventType } from '../utils';

interface EventTypeSelectorProps {
  value: EventType[];
  onChange: (value: EventType[]) => void;
}

export function EventTypeSelector({ value, onChange }: EventTypeSelectorProps) {
  const { t } = useTranslation();
  const eventLabel = useEventTypeLabel();
  const { data: eventTypesData, isLoading } = useEventTypes({ isActive: true, limit: 100 });

  // Transform API event types to options, grouped by domain
  const { eventOptions, groupedOptions } = useMemo(() => {
    if (!eventTypesData?.data?.length) {
      const fallback: EventTypeOption[] = FALLBACK_EVENT_TYPES.map(({ id, descriptionKey }) => ({
        id,
        label: eventLabel(id),
        description: t(descriptionKey),
      }));
      return { eventOptions: fallback, groupedOptions: null };
    }

    const options: EventTypeOption[] = eventTypesData.data.map((et) => ({
      // Stored as the DB code the builder sends (`TRIP_END`), not the API
      // slug (`trip-end`): defaults, presets and toggles all compare against
      // this id, so it must already be the normalized vocabulary.
      id: mapEventType(et.slug),
      label: eventLabel(et.slug, et.name),
      description: et.description || '',
      domain: et.domain,
    }));

    // Two slugs can normalize to one code (`trip` and `trip-end`); keep the
    // first so keys and toggles stay unique.

    // Group by domain
    const seen = new Set<string>();
    const deduped = options.filter((opt) => {
      if (seen.has(opt.id)) return false;
      seen.add(opt.id);
      return true;
    });
    const grouped = deduped.reduce(
      (acc, opt) => {
        const group = opt.domain
          ? t(`admin.eventDomains.${opt.domain}` as 'admin.eventDomains.GENERAL')
          : t('reports.otherEvents');
        acc[group] ??= [];
        acc[group].push(opt);
        return acc;
      },
      {} as Record<string, EventTypeOption[]>
    );

    return { eventOptions: deduped, groupedOptions: grouped };
  }, [eventTypesData, eventLabel, t]);

  const handleToggle = (eventType: EventType) => {
    if (value.includes(eventType)) {
      onChange(value.filter((id) => id !== eventType));
    } else {
      onChange([...value, eventType]);
    }
  };

  const handleSelectAll = () => {
    onChange(eventOptions.map((e) => e.id));
  };

  const handleClearAll = () => {
    onChange([]);
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className="space-y-4">
          <Skeleton className="h-6 w-32" />
          <div className="grid grid-cols-1  gap-3">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-20" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-foreground">{t('reports.eventTypes')}</h3>
        <div className="flex gap-2">
          <Button variant="link" type="button" onClick={handleSelectAll}>
            {t('reports.selectAll')}
          </Button>
          <span className="text-muted-foreground">|</span>
          <Button variant="link" type="button" onClick={handleClearAll}>
            {t('common.clear')}
          </Button>
        </div>
      </div>

      {groupedOptions ? (
        <div className="space-y-6">
          {Object.entries(groupedOptions).map(([groupName, items]) => (
            <div key={groupName}>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-sm font-medium text-muted-foreground">{groupName}</span>
              </div>
              <div className="grid grid-cols-1  gap-3">
                {items.map((eventType) => (
                  <EventTypeItem
                    key={eventType.id}
                    eventType={eventType}
                    isSelected={value.includes(eventType.id)}
                    onToggle={() => handleToggle(eventType.id)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1  gap-3">
          {eventOptions.map((eventType) => (
            <EventTypeItem
              key={eventType.id}
              eventType={eventType}
              isSelected={value.includes(eventType.id)}
              onToggle={() => handleToggle(eventType.id)}
            />
          ))}
        </div>
      )}
      {value.length === 0 && (
        <p className="text-sm text-muted-foreground">{t('reports.allEventTypes')}</p>
      )}
    </div>
  );
}

interface EventTypeItemProps {
  eventType: EventTypeOption;
  isSelected: boolean;
  onToggle: () => void;
}

function EventTypeItem({ eventType, isSelected, onToggle }: EventTypeItemProps) {
  return (
    <label
      className={`flex items-start gap-3 p-3 rounded-md border cursor-pointer transition-colors ${
        isSelected ? 'border-accent bg-accent/5' : 'border-border hover:bg-secondary/50'
      }`}
    >
      <Checkbox checked={isSelected} onChange={onToggle} className="mt-1" />
      <div>
        <p className="font-medium text-foreground">{eventType.label}</p>
        {eventType.description && (
          <p className="text-sm text-muted-foreground">{eventType.description}</p>
        )}
      </div>
    </label>
  );
}
