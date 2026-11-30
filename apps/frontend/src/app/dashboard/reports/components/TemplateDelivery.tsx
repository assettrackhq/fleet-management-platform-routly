import { useTranslation } from 'react-i18next';
import { Input, Label } from '@/components/ui';
import type { TemplateDraft } from '../templateConfig';
import { ScheduleFields } from './ScheduleFields';

interface TemplateDeliveryProps {
  draft: TemplateDraft;
  onChange: (draft: TemplateDraft) => void;
  timeZone: string;
  disabled: boolean;
  error: string | null;
}

export function TemplateDelivery({
  draft,
  onChange,
  timeZone,
  disabled,
  error,
}: TemplateDeliveryProps) {
  const { t } = useTranslation();
  return (
    <section className="space-y-3" aria-label={t('reports.schedule')}>
      <h2 className="font-semibold">{t('reports.schedule')}</h2>
      <p className="text-sm text-muted-foreground">
        {t('reports.organizationZone', { zone: timeZone })}
      </p>
      {disabled && (
        <p className="text-sm text-muted-foreground">{t('reports.deliveryRestricted')}</p>
      )}
      <fieldset disabled={disabled} className="min-w-0 space-y-3 disabled:opacity-70">
        <ScheduleFields
          value={draft.schedule}
          onChange={(schedule) => onChange({ ...draft, schedule })}
        />
        <Label htmlFor="template-recipients">{t('reports.sendTo')}</Label>
        <Input
          id="template-recipients"
          value={draft.recipients}
          onChange={(event) => onChange({ ...draft, recipients: event.target.value })}
          placeholder={t('reports.recipientsPlaceholder')}
        />
      </fieldset>
      {draft.schedule.frequency !== 'off' && (
        <p className="text-xs text-muted-foreground">{t('reports.scheduleCoverage')}</p>
      )}
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
    </section>
  );
}
