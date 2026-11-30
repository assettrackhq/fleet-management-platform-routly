import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Select } from '@/app/dashboard/components/Select';
import { Button, Input, Label, TEXTAREA_CONTROL } from '@/components/ui';
import { useTemplateMutations } from '@/hooks/useReportTemplates';
import type { ReportTemplate } from '@/lib/api/types';
import { fitRowGroupBy } from '../catalog';
import { draftFor, templateInput } from '../templateConfig';
import { isValidScheduleTime } from '../utils';
import { ReportTypeSelector } from './ReportTypeSelector';
import { ScopeFilter } from './ScopeFilter';
import { TemplateContent } from './TemplateContent';
import { TemplateDelivery } from './TemplateDelivery';
import { TemplateRun } from './TemplateRun';

interface TemplateFormProps {
  template?: ReportTemplate;
  timeZone: string;
  onSaved: (template: ReportTemplate) => void;
  onCancel: () => void;
}
export function TemplateForm({ template, timeZone, onSaved, onCancel }: TemplateFormProps) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(() => draftFor(template));
  const mutations = useTemplateMutations();
  const saving = mutations.create.isPending || mutations.update.isPending;
  const readOnly = template ? !template.canEdit : false;
  const scheduled = draft.schedule.frequency !== 'off';
  const input = templateInput(draft, template);
  const recipients = input.recipients ?? [];
  const validRecipients =
    recipients.length <= 20 &&
    recipients.every((email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
  const valid =
    Boolean(draft.name.trim()) &&
    (draft.content.reportType !== 'OBJECTS' || (input.columns ?? []).length > 0) &&
    (!scheduled || (isValidScheduleTime(draft.schedule.time) && recipients.length > 0)) &&
    validRecipients;
  const scheduleError =
    scheduled && !isValidScheduleTime(draft.schedule.time)
      ? t('reports.badTime')
      : scheduled && recipients.length === 0
        ? t('reports.needRecipients')
        : !validRecipients
          ? t('reports.invalidRecipients')
          : null;
  const save = async () => {
    try {
      if (template && !template.canChangeDelivery) {
        delete input.schedule;
        delete input.recipients;
      }
      const result = template
        ? await mutations.update.mutateAsync({ id: template.id, input })
        : await mutations.create.mutateAsync(input);
      toast.success(t('reports.templateSaved'));
      onSaved(result);
    } catch (error) {
      toast.error(t('reports.saveFailed'), {
        description: error instanceof Error ? error.message : undefined,
      });
    }
  };
  return (
    <div className="space-y-5 p-5 [&_button]:min-h-11 [&_button]:min-w-11 [&_select]:min-h-11 [&_input:not([type=radio]):not([type=checkbox])]:min-h-11">
      <fieldset disabled={readOnly || saving} className="min-w-0 space-y-5 disabled:opacity-70">
        <section className="space-y-3" aria-label={t('reports.general')}>
          <h2 className="font-semibold">{t('reports.general')}</h2>
          <Label htmlFor="template-name">{t('reports.name')}</Label>
          <Input
            id="template-name"
            maxLength={120}
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          />
          <Label htmlFor="template-description">{t('reports.description')}</Label>
          <textarea
            id="template-description"
            rows={2}
            className={`${TEXTAREA_CONTROL} field-sizing-content`}
            maxLength={500}
            value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          />
          <ReportTypeSelector
            value={draft.content.reportType}
            onChange={(reportType) =>
              setDraft({
                ...draft,
                content: {
                  ...draft.content,
                  reportType,
                  rowGroupBy: fitRowGroupBy(reportType, draft.content.rowGroupBy),
                },
              })
            }
          />
          <p className="text-sm">
            {t('reports.owner')}:{' '}
            {template?.isDefault
              ? t('reports.system')
              : (template?.owner?.name ?? template?.owner?.email ?? t('reports.you'))}
          </p>
        </section>
        <section className="space-y-3" aria-label={t('reports.content')}>
          <h2 className="font-semibold">{t('reports.content')}</h2>
          <TemplateContent
            value={draft.content}
            onChange={(content) => setDraft({ ...draft, content })}
          />
        </section>
        <section className="space-y-3" aria-label={t('reports.scopePeriod')}>
          <h2 className="font-semibold">{t('reports.scopePeriod')}</h2>
          <ScopeFilter
            vehicleIds={draft.content.vehicleIds}
            onVehicleIds={(vehicleIds) =>
              setDraft({ ...draft, content: { ...draft.content, vehicleIds } })
            }
            groupIds={draft.content.groupIds}
            onGroupIds={(groupIds) =>
              setDraft({ ...draft, content: { ...draft.content, groupIds } })
            }
            driverIds={draft.content.driverIds}
            onDriverIds={(driverIds) =>
              setDraft({ ...draft, content: { ...draft.content, driverIds } })
            }
          />
          <Label htmlFor="template-period">{t('reports.period')}</Label>
          <Select
            id="template-period"
            value={draft.period}
            onChange={(period) => setDraft({ ...draft, period })}
            options={[
              { value: 'YESTERDAY', label: t('reports.yesterday') },
              { value: 'LAST_7_DAYS', label: t('reports.last7Days') },
              { value: 'LAST_30_DAYS', label: t('reports.last30Days') },
            ]}
          />
        </section>
        <TemplateDelivery
          draft={draft}
          onChange={setDraft}
          timeZone={timeZone}
          disabled={template?.canChangeDelivery === false}
          error={scheduleError}
        />
      </fieldset>
      <div className="flex flex-wrap gap-2 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-5 max-md:-mb-5 max-md:border-t max-md:border-border max-md:bg-card max-md:px-5 max-md:py-3">
        {template && <TemplateRun template={template} />}
        {readOnly ? (
          <Button
            className="min-h-11"
            disabled={mutations.duplicate.isPending}
            onClick={async () => {
              try {
                if (template) onSaved(await mutations.duplicate.mutateAsync(template.id));
              } catch {
                toast.error(t('reports.duplicateFailed'));
              }
            }}
          >
            {t('reports.duplicateToEdit')}
          </Button>
        ) : (
          <>
            <Button className="min-h-11" onClick={save} disabled={!valid || saving}>
              {saving ? t('reports.saving') : t('reports.save')}
            </Button>
            <Button className="min-h-11" variant="outline" onClick={onCancel} disabled={saving}>
              {t('reports.cancel')}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
