import { Radio } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Card,
  Checkbox,
  DeleteConfirmModal,
  EmptyState,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { CommandHistory } from './CommandHistory';
import { CommandTemplates } from './CommandTemplates';
import { DESTRUCTIVE, TTL_OPTIONS, useCommandsPanel } from './hooks';

interface CommandsPanelProps {
  vehicleId: string;
  /** Which gateway this vehicle is bound to; null means none. */
  provider: string | null;
}

/**
 * Telling this vehicle's tracker to do something.
 *
 * Only the commands the configured gateway can actually carry are offered, and
 * the two that take a vehicle off the road ask first. The engine cut sits last
 * and looks like what it is.
 */
export function CommandsPanel({ vehicleId, provider }: CommandsPanelProps) {
  const { t } = useTranslation();
  const panel = useCommandsPanel(vehicleId, provider);

  if (panel.isLoading) {
    return (
      <Card className="flex items-center justify-center p-6">
        <Spinner size="sm" />
      </Card>
    );
  }

  if (!panel.isConfigured) {
    return (
      <Card className="gap-0">
        <EmptyState
          title={provider ? t('commands.notConfigured', { provider }) : t('commands.noProvider')}
          description={t('commands.configureHint')}
          className="py-8"
        />
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Card className="gap-3 p-4">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-medium text-foreground text-sm">{t('commands.title')}</h3>
        </div>
        <p className="text-muted-foreground text-xs">{t('commands.acceptedHint')}</p>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="command-ttl" className="text-muted-foreground text-xs">
            {t('commands.ttl')}
          </label>
          <Select
            value={String(panel.ttlSeconds)}
            onValueChange={(value) => panel.setTtlSeconds(Number(value))}
          >
            <SelectTrigger id="command-ttl" className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TTL_OPTIONS.map((seconds) => (
                <SelectItem key={seconds} value={String(seconds)}>
                  {t(`commands.ttlOptions.${seconds}` as never)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap gap-2">
          {panel.available
            .filter((type) => type !== 'CUSTOM')
            .map((type) => (
              <Button
                key={type}
                variant={DESTRUCTIVE.includes(type) ? 'outline' : 'secondary'}
                size="sm"
                className={cn(
                  DESTRUCTIVE.includes(type) && 'border-error/40 text-error hover:bg-error/12'
                )}
                disabled={panel.isDisabled(type) || panel.isSending}
                onClick={() => panel.run(type)}
                title={panel.isDisabled(type) ? t('commands.adminOnly') : undefined}
              >
                {t(`commands.types.${type}` as never)}
              </Button>
            ))}
        </div>

        {panel.available.includes('CUSTOM') && (
          <div className="flex items-end gap-2">
            <div className="flex flex-1 flex-col gap-1.5">
              <label htmlFor="command-text" className="text-muted-foreground text-xs">
                {t('commands.types.CUSTOM')}
              </label>
              <Input
                id="command-text"
                value={panel.customText}
                onChange={(event) => panel.setCustomText(event.target.value)}
                placeholder={t('commands.customPlaceholder')}
                disabled={panel.isDisabled('CUSTOM')}
              />
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={
                panel.isDisabled('CUSTOM') || panel.isSending || panel.customText.trim() === ''
              }
              onClick={() => panel.run('CUSTOM')}
            >
              {t('commands.send')}
            </Button>
          </div>
        )}
        {panel.available.includes('CUSTOM') && !panel.isDisabled('CUSTOM') && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-muted-foreground text-xs">
              <Checkbox
                checked={panel.templateName !== null}
                onChange={(event) => panel.setTemplateName(event.target.checked ? '' : null)}
              />
              {t('commands.saveAsTemplate')}
            </label>
            {panel.templateName !== null && (
              <Input
                value={panel.templateName}
                onChange={(event) => panel.setTemplateName(event.target.value)}
                placeholder={t('commands.templateName')}
                aria-label={t('commands.templateName')}
                maxLength={80}
                className="w-56"
              />
            )}
          </div>
        )}
      </Card>

      <CommandTemplates
        templates={panel.templates}
        isDisabled={(template) => panel.isDisabled(template.type)}
        isSending={panel.isSending}
        onRun={panel.runTemplate}
        onRemove={panel.removeTemplate}
      />

      <CommandHistory
        commands={panel.history}
        isLoading={panel.isLoadingHistory}
        onCancel={panel.cancel}
      />

      <DeleteConfirmModal
        isOpen={panel.confirming !== null}
        onClose={panel.cancelConfirm}
        onConfirm={panel.confirm}
        title={t('commands.confirmTitle')}
        message={t(`commands.confirm.${panel.confirming ?? 'REBOOT'}` as never)}
        confirmLabel={t('commands.send')}
        isLoading={panel.isSending}
      />
    </div>
  );
}
