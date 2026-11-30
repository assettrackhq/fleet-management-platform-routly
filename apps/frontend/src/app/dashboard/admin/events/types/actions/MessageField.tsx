import { ALERT_MESSAGE_PLACEHOLDERS, renderAlertMessage } from '@routly/shared';
import { useTranslation } from 'react-i18next';
import { Button, Label } from '@/components/ui';

interface MessageFieldProps {
  value: string;
  onChange: (value: string) => void;
}

/** What a placeholder reads as in the preview: an invented but plausible event. */
const SAMPLE = {
  unit: 'Truck 12',
  driver: 'Ann Lindqvist',
  value: '112',
  location: '59.33258, 18.06490',
  time: '2026-10-23T10:15:00.000Z',
  event: 'Speeding',
} as const;

/** The alert's own sentence, with the markers the pipeline fills in and a preview. */
export function MessageField({ value, onChange }: MessageFieldProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <Label htmlFor="action-message">{t('alerts.actions.message')}</Label>
      <textarea
        id="action-message"
        value={value}
        maxLength={500}
        rows={2}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-md border border-border bg-background p-2 text-sm"
      />
      <div className="flex flex-wrap gap-2">
        {ALERT_MESSAGE_PLACEHOLDERS.map((name) => (
          <Button
            key={name}
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={() => onChange(`${value}{${name}}`)}
          >
            {t(`alerts.actions.placeholder.${name}`)}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{t('alerts.actions.messageHint')}</p>
      {value.trim() && (
        <p className="rounded-md bg-muted/40 p-2 text-sm text-foreground">
          <span className="text-muted-foreground">{t('alerts.actions.preview')}: </span>
          {renderAlertMessage(value, SAMPLE)}
        </p>
      )}
    </div>
  );
}
