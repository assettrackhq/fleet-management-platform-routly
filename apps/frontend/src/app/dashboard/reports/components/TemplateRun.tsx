import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, Label, ModalShell } from '@/components/ui';
import { useCreateReportRun } from '@/hooks/useReportRuns';
import type { ReportTemplate } from '@/lib/api/types';
import { RunDialog } from '../runs/RunDialog';
import { draftFor, periodRange } from '../templateConfig';
import { buildDateBounds } from '../utils';
import { ScopeFilter } from './ScopeFilter';

interface TemplateRunProps {
  template: ReportTemplate;
}
export function TemplateRun({ template }: TemplateRunProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const [form, setForm] = useState(false);
  const [runId, setRunId] = useState<string | null>(null);
  const [period, setPeriod] = useState(() => periodRange(template.defaultPeriod ?? 'LAST_7_DAYS'));
  const [scope, setScope] = useState(() => draftFor(template).content);
  const create = useCreateReportRun();
  return (
    <>
      <Button className="min-h-11" onClick={() => setForm(true)}>
        {t('reports.run')}
      </Button>
      {form && (
        <ModalShell
          labelledBy={titleId}
          onClose={() => setForm(false)}
          className="w-[95vw] max-w-lg"
        >
          <form
            className="max-h-[85dvh] space-y-4 overflow-auto p-5 [&_button]:min-h-11 [&_input]:min-h-11"
            onSubmit={(event) => {
              event.preventDefault();
              create.mutate(
                {
                  id: template.id,
                  parameters: {
                    ...buildDateBounds(period),
                    vehicleIds: scope.vehicleIds,
                    groupIds: scope.groupIds,
                    driverIds: scope.driverIds,
                  },
                },
                {
                  onSuccess: (run) => {
                    setForm(false);
                    setRunId(run.id);
                  },
                }
              );
            }}
          >
            <h2 id={titleId} className="text-lg font-semibold">
              {t('reports.runTemplate', { name: template.name })}
            </h2>
            <Label htmlFor={`${titleId}-from`}>{t('reports.from')}</Label>
            <Input
              required
              type="date"
              id={`${titleId}-from`}
              value={period.from}
              max={period.to}
              onChange={(event) => setPeriod({ ...period, from: event.target.value })}
            />
            <Label htmlFor={`${titleId}-to`}>{t('reports.to')}</Label>
            <Input
              required
              type="date"
              id={`${titleId}-to`}
              value={period.to}
              min={period.from}
              onChange={(event) => setPeriod({ ...period, to: event.target.value })}
            />
            <ScopeFilter
              vehicleIds={scope.vehicleIds}
              groupIds={scope.groupIds}
              driverIds={scope.driverIds}
              onVehicleIds={(vehicleIds) => setScope({ ...scope, vehicleIds })}
              onGroupIds={(groupIds) => setScope({ ...scope, groupIds })}
              onDriverIds={(driverIds) => setScope({ ...scope, driverIds })}
            />
            {create.error && (
              <p role="alert" className="text-error">
                {t('reports.generateFailed')}: {create.error.message}
              </p>
            )}
            <div className="flex gap-2">
              <Button
                type="submit"
                disabled={create.isPending || !period.from || !period.to || period.from > period.to}
              >
                {t('reports.run')}
              </Button>
              <Button type="button" variant="outline" onClick={() => setForm(false)}>
                {t('reports.cancel')}
              </Button>
            </div>
          </form>
        </ModalShell>
      )}
      {runId && <RunDialog runId={runId} onRun={setRunId} onClose={() => setRunId(null)} />}
    </>
  );
}
