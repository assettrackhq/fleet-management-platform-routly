import { X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Card, DeleteConfirmModal } from '@/components/ui';
import type { CommandTemplateView } from '@/lib/api';

interface CommandTemplatesProps {
  templates: CommandTemplateView[];
  isDisabled: (template: CommandTemplateView) => boolean;
  isSending: boolean;
  onRun: (template: CommandTemplateView) => void;
  onRemove: (templateId: string) => void;
}

/** Saved commands for this tracker family: one click sends, the cross forgets once confirmed. */
export function CommandTemplates({
  templates,
  isDisabled,
  isSending,
  onRun,
  onRemove,
}: CommandTemplatesProps) {
  const { t } = useTranslation();
  const [removing, setRemoving] = useState<CommandTemplateView | null>(null);
  if (templates.length === 0) return null;

  return (
    <Card className="gap-2 p-4">
      <h3 className="font-medium text-foreground text-sm">{t('commands.templates')}</h3>
      <ul className="flex flex-wrap gap-2">
        {templates.map((template) => (
          <li key={template.id} className="flex items-center rounded-md border border-border">
            <Button
              variant="ghost"
              size="sm"
              disabled={isDisabled(template) || isSending}
              onClick={() => onRun(template)}
              title={
                typeof template.payload?.text === 'string'
                  ? template.payload.text
                  : t(`commands.types.${template.type}` as never)
              }
            >
              {template.name}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('commands.deleteTemplate', { name: template.name })}
              onClick={() => setRemoving(template)}
            >
              <X className="h-3.5 w-3.5" />
            </Button>
          </li>
        ))}
      </ul>
      <DeleteConfirmModal
        isOpen={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) onRemove(removing.id);
          setRemoving(null);
        }}
        title={t('commands.deleteTemplateTitle')}
        message={t('common.deleteConfirm', { name: removing?.name ?? '' })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
      />
    </Card>
  );
}
