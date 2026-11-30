import { API_SCOPES, type ApiScope, SCOPE_MIN_ROLE, scopesAboveRole } from '@routly/shared';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Checkbox, Label } from '@/components/ui';
import type { ApiKeyRole } from '@/lib/api';
import { cn } from '@/lib/utils';

interface ScopePickerProps {
  role: ApiKeyRole;
  value: ApiScope[];
  onChange: (scopes: ApiScope[]) => void;
}

/** The scope that can stop a vehicle, drawn so nobody ticks it by accident. */
const DANGEROUS: ApiScope = 'commands:control';

/** i18next reads `:` as a namespace separator, so the key drops it. */
function labelKey(scope: ApiScope): string {
  return scope === 'commands:control' ? 'commandsControl' : scope;
}

/**
 * One tick-box per scope, each with what it lets the key do.
 *
 * A scope the chosen role cannot hold is shown disabled with the role it needs,
 * rather than hidden: the admin should see that raising the role is the way to
 * it, and the server would answer 400 anyway.
 */
export function ScopePicker({ role, value, onChange }: ScopePickerProps) {
  const { t } = useTranslation();

  const toggle = (scope: ApiScope, isOn: boolean) =>
    onChange(isOn ? [...value, scope] : value.filter((existing) => existing !== scope));

  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 font-medium text-sm text-foreground">
        {t('apiKeys.scopesLabel')}
      </legend>
      <ul className="flex flex-col gap-1 rounded-md border border-border p-1">
        {API_SCOPES.map((scope) => {
          const isAllowed = scopesAboveRole([scope], role).length === 0;
          const isDangerous = scope === DANGEROUS;
          const id = `api-key-scope-${scope.replace(':', '-')}`;
          return (
            <li key={scope}>
              <Label
                htmlFor={id}
                className={cn(
                  'flex min-h-11 cursor-pointer items-start gap-2.5 rounded-sm px-2 py-1.5 font-normal',
                  isAllowed ? 'hover:bg-muted/50' : 'cursor-not-allowed opacity-60',
                  isDangerous && isAllowed && value.includes(scope) && 'bg-warning/10'
                )}
              >
                <Checkbox
                  id={id}
                  checked={value.includes(scope)}
                  disabled={!isAllowed}
                  onChange={(event) => toggle(scope, event.target.checked)}
                  className="mt-0.5"
                />
                <span className="flex flex-col gap-0.5">
                  <span
                    className={cn(
                      'flex items-center gap-1.5 text-sm',
                      isDangerous ? 'text-warning' : 'text-foreground'
                    )}
                  >
                    {isDangerous && <TriangleAlert className="size-3.5" aria-hidden="true" />}
                    {t(`apiKeys.scopes.${labelKey(scope)}.label` as never)}
                    <code className="text-2xs text-muted-foreground">{scope}</code>
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {t(`apiKeys.scopes.${labelKey(scope)}.description` as never)}
                  </span>
                  {isDangerous && isAllowed && (
                    <span className="text-warning text-xs font-medium">
                      {t('apiKeys.scopeDangerous')}
                    </span>
                  )}
                  {!isAllowed && (
                    <span className="text-xs text-muted-foreground">
                      {t('apiKeys.scopeNeedsRole', { role: SCOPE_MIN_ROLE[scope] })}
                    </span>
                  )}
                </span>
              </Label>
            </li>
          );
        })}
      </ul>
      <p className="text-muted-foreground text-xs">{t('apiKeys.scopesHint')}</p>
    </fieldset>
  );
}
