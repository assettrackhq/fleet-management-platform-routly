import type { ExpressionTriggerConfig } from '@routly/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { TEXTAREA_CONTROL } from '@/components/ui';
import { TriggerField } from './triggerFields';
import { useTriggerConfig } from './useTriggerConfig';

export function ExpressionConfig() {
  const { t } = useTranslation();
  const fieldId = useId();
  const { config, updateConfig } = useTriggerConfig<ExpressionTriggerConfig>();

  const variablesText = Object.entries(config.variables ?? {})
    .map(([k, v]) => `${k}=${v}`)
    .join('\n');

  const handleVariablesChange = (text: string) => {
    const vars: Record<string, string> = {};
    text.split('\n').forEach((line) => {
      const [key, ...valueParts] = line.split('=');
      if (key && valueParts.length > 0) {
        vars[key.trim()] = valueParts.join('=').trim();
      }
    });
    updateConfig('variables', vars);
  };

  return (
    <div className="space-y-4">
      <TriggerField
        id={`${fieldId}-expression`}
        label={t('admin.expression')}
        required
        hint={t('admin.expressionHint')}
      >
        <textarea
          id={`${fieldId}-expression`}
          value={config.expression ?? ''}
          onChange={(e) => updateConfig('expression', e.target.value)}
          rows={3}
          className={`${TEXTAREA_CONTROL} font-mono`}
          placeholder={t('admin.egExpression')}
        />
      </TriggerField>

      <TriggerField
        id={`${fieldId}-variables`}
        label={t('admin.variables')}
        hint={t('admin.variablesHint')}
      >
        <textarea
          id={`${fieldId}-variables`}
          value={variablesText}
          onChange={(e) => handleVariablesChange(e.target.value)}
          rows={3}
          className={`${TEXTAREA_CONTROL} font-mono`}
          placeholder="maxSpeed=120&#10;minRpm=1000"
        />
      </TriggerField>

      <div className="p-3 bg-background rounded-md border border-border">
        <p className="text-sm text-muted-foreground mb-1">{t('admin.exprLabel')}</p>
        <code className="text-xs text-foreground block whitespace-pre-wrap">
          {config.expression || t('admin.notSet')}
        </code>
        {Object.keys(config.variables ?? {}).length > 0 && (
          <>
            <p className="text-sm text-muted-foreground mt-2 mb-1">{t('admin.varsLabel')}</p>
            <code className="text-xs text-foreground">
              {Object.entries(config.variables ?? {})
                .map(([k, v]) => `${k}=${v}`)
                .join(', ')}
            </code>
          </>
        )}
      </div>
    </div>
  );
}
