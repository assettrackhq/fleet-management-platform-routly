import type { CustomFieldDefinition } from '@routly/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  Button,
  Card,
  DeleteConfirmModal,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui';
import { useCustomFields, useRefreshCustomFields } from '@/hooks/useCustomFields';
import { useRole } from '@/hooks/useRole';
import { customFieldsApi } from '@/lib/api/customFields';
import { DefinitionForm } from './DefinitionForm';

export function CustomFieldsSettings() {
  const { t } = useTranslation();
  const { isAtLeast } = useRole();
  const canEdit = isAtLeast('MANAGER');
  const { data: definitions, isLoading, isError } = useCustomFields();
  const refresh = useRefreshCustomFields();
  const [editing, setEditing] = useState<CustomFieldDefinition | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<CustomFieldDefinition | null>(null);
  const mutate = async (action: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await action();
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('customFields.failed'));
    } finally {
      setBusy(false);
    }
  };
  if (isLoading) return <Spinner />;
  if (isError) return <p role="alert">{t('customFields.failed')}</p>;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">{t('customFields.title')}</h3>
        {canEdit && (
          <Button className="min-h-11" onClick={() => setEditing('new')}>
            {t('customFields.create')}
          </Button>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{t('customFields.description')}</p>
      {editing && canEdit && (
        <DefinitionForm
          key={editing === 'new' ? 'new' : editing.id}
          definition={editing === 'new' ? undefined : editing}
          onSaved={() => {
            setEditing(null);
            void refresh();
          }}
          onCancel={() => setEditing(null)}
        />
      )}
      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('customFields.label')}</TableHead>
              <TableHead>{t('customFields.type')}</TableHead>
              <TableHead>{t('customFields.required')}</TableHead>
              {canEdit && <TableHead>{t('customFields.actions')}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {definitions?.map((def, index) => (
              <TableRow key={def.id}>
                <TableCell>{def.label}</TableCell>
                <TableCell>{t(`customFields.types.${def.type}`)}</TableCell>
                <TableCell>{def.required ? t('customFields.yes') : t('customFields.no')}</TableCell>
                {canEdit && (
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Button
                        className="min-h-11"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => setEditing(def)}
                      >
                        {t('customFields.edit')}
                      </Button>
                      <Button
                        className="min-h-11"
                        variant="ghost"
                        disabled={busy || index === 0}
                        onClick={() =>
                          void mutate(async () => {
                            const previous = definitions[index - 1];
                            if (!previous) return;
                            // Normalize positions, including equal positions from concurrent creates.
                            const ordered = [...definitions];
                            ordered[index - 1] = def;
                            ordered[index] = previous;
                            for (const [position, row] of ordered.entries())
                              await customFieldsApi.update(row.id, { position });
                          })
                        }
                      >
                        {t('customFields.moveUp')}
                      </Button>
                      <Button
                        className="min-h-11"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => setDeleting(def)}
                      >
                        {t('customFields.delete')}
                      </Button>
                    </div>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {!definitions?.length && (
          <p className="p-4 text-muted-foreground">{t('customFields.empty')}</p>
        )}
      </Card>
      <DeleteConfirmModal
        isOpen={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          void mutate(() => customFieldsApi.remove(deleting.id)).then(() => setDeleting(null));
        }}
        title={t('customFields.deleteTitle')}
        message={t('customFields.deleteConfirm', { label: deleting?.label ?? '' })}
        confirmLabel={t('customFields.delete')}
        cancelLabel={t('common.cancel')}
        isLoading={busy}
      />
    </div>
  );
}
