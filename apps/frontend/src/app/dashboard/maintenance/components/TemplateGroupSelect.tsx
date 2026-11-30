import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui';
import { useGroups } from '@/hooks';

interface TemplateGroupSelectProps {
  value: string;
  onChange: (groupId: string) => void;
}

/** Which group a template stamps by default. Fleet-wide when none. */
export function TemplateGroupSelect({ value, onChange }: TemplateGroupSelectProps) {
  const { t } = useTranslation();
  const { data: groupsData } = useGroups({ limit: 100 });
  const groups = groupsData?.data ?? [];

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="template-group">{t('maintenance.bulkGroup')}</Label>
      <select
        id="template-group"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[44px] rounded-md border border-border bg-card px-2 text-sm"
      >
        <option value="none">{t('maintenance.allGroups')}</option>
        {groups.map((group) => (
          <option key={group.id} value={group.id}>
            {group.name}
          </option>
        ))}
      </select>
    </div>
  );
}
