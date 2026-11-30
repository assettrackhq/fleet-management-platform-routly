import { Bell } from 'lucide-react';
import { useId } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Checkbox, Input, Label, SELECT_CONTROL } from '@/components/ui';
import { STATE_TOKENS, stateBadgeClass, stateTextClass } from '@/lib/stateAppearance';
import { STATE_ICONS, type StateIconName } from '@/lib/stateIcons';
import type { EventTypeFormData } from '../types';
import { ResetDisplayButton } from './ResetDisplayButton';

const ICON_NAMES = Object.keys(STATE_ICONS) as StateIconName[];

interface DisplayTabProps {
  /** System states show like any other type, but their trigger stays locked. */
  isSystem?: boolean;
  eventTypeId?: string;
  /** This organization has its own display of this system state. */
  overridden?: boolean;
}

/**
 * Whether and how an active state shows: on the map, in the unit list, in
 * which color and icon, winning markers at which priority — with the marker
 * and the badge previewed live, drawn from the same table the map will read.
 */
export function DisplayTab({ isSystem = false, eventTypeId, overridden = false }: DisplayTabProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<EventTypeFormData>();

  const stateMode = useWatch({ control, name: 'stateMode' });
  const color = useWatch({ control, name: 'display.color' });
  const iconName = useWatch({ control, name: 'display.icon' }) as StateIconName | null;
  const showOnMap = useWatch({ control, name: 'display.showOnMap' });
  const showInUnitList = useWatch({ control, name: 'display.showInUnitList' });

  const Icon = (iconName && STATE_ICONS[iconName]) || Bell;

  return (
    <div className="space-y-5">
      {isSystem && overridden && eventTypeId && <ResetDisplayButton eventTypeId={eventTypeId} />}

      <div>
        <Label htmlFor={`${fieldId}-state-mode`} className="block mb-1">
          {t('admin.stateMode')}
        </Label>
        {isSystem ? (
          <p className="text-sm text-muted-foreground">{t('admin.stateModeLocked')}</p>
        ) : (
          // A stored null means "whatever this trigger type defaults to", and
          // without an option for it the browser showed the first option
          // instead — so a sensor leap, which defaults to POINT, read as
          // STATEFUL and became STATEFUL on the next save.
          <select
            id={`${fieldId}-state-mode`}
            {...register('stateMode', {
              setValueAs: (value: string) => (value === '' ? null : value),
            })}
            className={SELECT_CONTROL}
          >
            <option value="">{t('admin.stateModeDefault')}</option>
            <option value="STATEFUL">{t('admin.stateful')}</option>
            <option value="POINT">{t('admin.point')}</option>
          </select>
        )}
        <p className="mt-1 text-sm text-muted-foreground">{t('admin.stateModeHint')}</p>
      </div>

      {/* Hold window, for POINT types that should stay lit after the moment */}
      {(stateMode === 'POINT' || stateMode === null) && (
        <div>
          <Label className="block mb-1" htmlFor="display-hold">
            {t('admin.holdMinutes')}
          </Label>
          <Input
            id="display-hold"
            type="number"
            min={0}
            max={1440}
            {...register('display.holdMinutes', { valueAsNumber: true })}
          />
          <p className="mt-1 text-sm text-muted-foreground">{t('admin.holdMinutesHint')}</p>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex min-h-11 items-center gap-2">
          <Checkbox id="display-map" {...register('display.showOnMap')} />
          <Label htmlFor="display-map">{t('admin.showOnMap')}</Label>
        </div>
        <div className="flex min-h-11 items-center gap-2">
          <Checkbox id="display-list" {...register('display.showInUnitList')} />
          <Label htmlFor="display-list">{t('admin.showInUnitList')}</Label>
        </div>
        {!showOnMap && !showInUnitList && (
          <p className="text-sm text-warning">{t('admin.nowhereToShow')}</p>
        )}
      </div>

      {/* Color + icon */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor={`${fieldId}-color`} className="block mb-1">
            {t('admin.stateColor')}
          </Label>
          <select id={`${fieldId}-color`} {...register('display.color')} className={SELECT_CONTROL}>
            <option value="">{t('admin.stateColorAuto')}</option>
            {STATE_TOKENS.map((token) => (
              <option key={token} value={token}>
                {token}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor={`${fieldId}-icon`} className="block mb-1">
            {t('admin.stateIcon')}
          </Label>
          <select id={`${fieldId}-icon`} {...register('display.icon')} className={SELECT_CONTROL}>
            <option value="">{t('admin.stateIconAuto')}</option>
            {ICON_NAMES.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <Label className="block mb-1" htmlFor="display-priority">
          {t('admin.statePriority')}
        </Label>
        <Input
          id="display-priority"
          type="number"
          min={0}
          max={100}
          {...register('display.priority', { valueAsNumber: true })}
        />
        <p className="mt-1 text-sm text-muted-foreground">{t('admin.statePriorityHint')}</p>
        {errors.display && <p className="mt-1 text-sm text-error">{t('admin.fixErrors')}</p>}
      </div>

      {/* Live preview: the marker and the badge the map will draw */}
      <div>
        <Label className="block mb-2">{t('admin.statePreview')}</Label>
        <div className="flex items-center gap-4 rounded-md border border-border bg-card p-4">
          {/* The glyph is cut out in the card colour: every state tone clears AA on it. */}
          <span
            className={`flex size-8 items-center justify-center rounded-full bg-current ${stateTextClass(color)}`}
            aria-hidden="true"
          >
            <Icon className="size-4 text-card" />
          </span>
          <span className={`rounded-md px-2 py-0.5 text-sm font-medium ${stateBadgeClass(color)}`}>
            {t('admin.statePreviewLabel')}
          </span>
          {!showOnMap && !showInUnitList && (
            <span className="text-sm text-muted-foreground">{t('admin.statePreviewHidden')}</span>
          )}
        </div>
      </div>
    </div>
  );
}
