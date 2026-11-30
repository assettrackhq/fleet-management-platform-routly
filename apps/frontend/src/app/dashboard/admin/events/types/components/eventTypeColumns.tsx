import type { TFunction } from 'i18next';
import { Lock } from 'lucide-react';
import { type RecordColumn, recordHref } from '@/components/records';
import { Badge, Button } from '@/components/ui';
import type { EventTypeWithCategory } from '@/lib/api';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { SEVERITY_BADGE_VARIANT, type Severity } from '../types';

interface EventTypeActions {
  /** Absent for a role that cannot delete. */
  remove?: (row: EventTypeWithCategory) => void;
  pending: boolean;
}

export function eventTypeColumns(
  t: TFunction,
  actions: EventTypeActions
): RecordColumn<EventTypeWithCategory>[] {
  const column = (
    key: string,
    header: string,
    render: RecordColumn<EventTypeWithCategory>['render']
  ): RecordColumn<EventTypeWithCategory> => ({ key, header, render });
  const name = column('name', t('common.name'), (row) => (
    <span className="flex items-center gap-2">
      {row.name}
      {row.isSystem && (
        <Badge variant="info">
          <Lock />
          {t('admin.system')}
        </Badge>
      )}
    </span>
  ));
  name.href = (row) => recordHref('event-type', row.id);
  return [
    name,
    column('domain', t('admin.domain'), (row) =>
      t(`admin.eventDomains.${row.domain}` as 'admin.eventDomains.GENERAL')
    ),
    column('trigger', t('admin.triggerType'), (row) =>
      // An unknown value from the API reads as itself rather than as a missing key.
      t(`events.triggerTypes.${row.triggerType}` as 'events.triggerTypes.THRESHOLD', {
        defaultValue: row.triggerType,
      })
    ),
    column('severity', t('admin.severity'), (row) => (
      <Badge variant={SEVERITY_BADGE_VARIANT[row.severity as Severity] ?? 'secondary'}>
        {t(`alerts.severity.${row.severity}` as 'alerts.severity.LOW', {
          defaultValue: row.severity,
        })}
      </Badge>
    )),
    column('status', t('common.status'), (row) => (
      <Badge variant={row.isActive ? 'success' : 'secondary'}>
        {row.isActive ? t('common.active') : t('common.inactive')}
      </Badge>
    )),
    column('updated', t('admin.updatedAt'), (row) =>
      formatDateTime(new Date(row.updatedAt), DATETIME_SECONDS)
    ),
    column('actions', t('common.actions'), (row) =>
      row.isSystem || !actions.remove ? null : (
        <Button
          variant="ghost"
          className="min-h-11"
          disabled={actions.pending}
          onClick={(event) => {
            event.stopPropagation();
            actions.remove?.(row);
          }}
        >
          {t('common.delete')}
        </Button>
      )
    ),
  ];
}
