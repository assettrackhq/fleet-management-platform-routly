import type { TFunction } from 'i18next';
import { FileBarChart } from 'lucide-react';
import type { RecordDescriptor } from '@/components/records';
import { RecordNotes } from '@/components/records/detail';
import type { ReportTemplate } from '@/lib/api/types';
import { RunTimeline } from '../runs/RunTimeline';
import { TemplateForm } from './TemplateForm';

interface TemplateDescriptorOptions {
  template?: ReportTemplate;
  timeZone: string;
  onSaved: (template: ReportTemplate) => void;
  onCancel: () => void;
}
export function templateDescriptor(
  t: TFunction,
  options: TemplateDescriptorOptions
): RecordDescriptor {
  const { template } = options;
  return {
    icon: <FileBarChart className="size-5" />,
    title: template?.name ?? t('reports.newTemplate'),
    subtitle: template?.isDefault ? t('reports.system') : undefined,
    record: { type: 'report-template', id: template?.id ?? 'new' },
    sections: [],
    home: () => (
      <TemplateForm key={`${template?.id ?? 'new'}:${template?.updatedAt ?? ''}`} {...options} />
    ),
    tabs: template
      ? [
          {
            id: 'timeline',
            label: t('reports.timeline'),
            render: () => <RunTimeline templateId={template.id} />,
          },
          {
            id: 'notes',
            label: t('reports.notes'),
            render: () => <RecordNotes type="report-template" id={template.id} />,
          },
        ]
      : [],
  };
}
