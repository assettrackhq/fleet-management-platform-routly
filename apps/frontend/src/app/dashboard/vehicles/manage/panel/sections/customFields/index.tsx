import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useRole } from '@/hooks';
import { useCustomFields } from '@/hooks/useCustomFields';
import { EditableSection, SectionShell } from '../../PropertySection';
import type { SectionProps } from '../../types';
import { CustomFieldControls } from './Controls';

export function AdditionalFieldsSection({ vehicle, save }: SectionProps) {
  const { t } = useTranslation();
  const { isAtLeast } = useRole();
  const { data: definitions } = useCustomFields();
  if (!definitions) return null;
  if (!definitions.length)
    return isAtLeast('MANAGER') ? (
      <SectionShell id="additional" title={t('customFields.title')}>
        <p className="text-sm text-muted-foreground">
          {t('customFields.empty')}{' '}
          <Link
            className="inline-flex min-h-11 items-center underline"
            to="/dashboard/settings"
            search={{ tab: 'custom-fields' }}
          >
            {t('customFields.manage')}
          </Link>
        </p>
      </SectionShell>
    ) : null;
  return (
    <EditableSection
      id="additional"
      title={t('customFields.title')}
      values={{ customFields: vehicle.customFields ?? {} }}
      onSave={save}
    >
      <CustomFieldControls definitions={definitions} />
    </EditableSection>
  );
}
