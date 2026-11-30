import { Loader2, Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { MultiSelectCombobox, type MultiSelectOption } from '@/components/ui/MultiSelectCombobox';

export interface GrantItem {
  /** Grant row id (unused for matching). */
  id: string;
  /** Resource id (vehicleId / groupId). */
  resourceId: string;
  label: string;
}

interface GrantSectionProps {
  title: string;
  /** Currently granted resources. */
  grants: GrantItem[];
  /** All selectable org resources. */
  options: MultiSelectOption[];
  isLoadingOptions?: boolean;
  onAdd: (resourceIds: string[]) => Promise<void>;
  /** Asks to revoke; the owner confirms before anything is removed. */
  onRemove: (resourceId: string) => void;
  emptyLabel: string;
}

/** Reusable grant list + multiselect adder for one resource type. */
export function GrantSection({
  title,
  grants,
  options,
  isLoadingOptions,
  onAdd,
  onRemove,
  emptyLabel,
}: GrantSectionProps) {
  const { t } = useTranslation();
  const [pending, setPending] = useState<string[]>([]);
  const [isAdding, setIsAdding] = useState(false);

  // Hide already-granted resources from the adder.
  const grantedIds = useMemo(() => new Set(grants.map((g) => g.resourceId)), [grants]);
  const availableOptions = useMemo(
    () => options.filter((o) => !grantedIds.has(o.value)),
    [options, grantedIds]
  );

  const handleAdd = async () => {
    if (pending.length === 0) return;
    setIsAdding(true);
    try {
      await onAdd(pending);
      setPending([]);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="space-y-3">
      <h4 className="text-sm font-semibold text-foreground">{title}</h4>

      {grants.length === 0 ? (
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {grants.map((g) => (
            <span
              key={g.id}
              className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 text-sm rounded-md
                bg-secondary text-foreground"
            >
              {g.label}
              <Button
                variant="ghost"
                onClick={() => onRemove(g.resourceId)}
                aria-label={t('admin.revokeGrant', { name: g.label })}
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            </span>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <MultiSelectCombobox
            options={availableOptions}
            value={pending}
            onChange={setPending}
            isLoading={isLoadingOptions}
            placeholder={t('admin.addGrant', { what: title.toLowerCase() })}
            showSelectAll={false}
          />
        </div>
        <Button
          className="flex items-center gap-1.5 shrink-0"
          onClick={handleAdd}
          disabled={pending.length === 0 || isAdding}
        >
          {isAdding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          {t('common.add')}
        </Button>
      </div>
    </div>
  );
}
