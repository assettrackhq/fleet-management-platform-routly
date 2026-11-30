import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * What the app is asking to do, in words rather than scope names.
 *
 * Only scopes Routly offers have a description; anything else the request
 * carries is shown by its raw name, so nothing is granted unseen.
 */

const KNOWN = ['read', 'write', 'commands', 'admin', 'offline_access'] as const;
type KnownScope = (typeof KNOWN)[number];

const isKnown = (scope: string): scope is KnownScope =>
  (KNOWN as readonly string[]).includes(scope);

interface ScopeListProps {
  scopes: string[];
}

export function ScopeList({ scopes }: ScopeListProps) {
  const { t } = useTranslation();

  return (
    <ul className="space-y-3">
      {scopes.map((scope) => (
        <li key={scope} className="flex gap-3">
          <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">
              {isKnown(scope) ? t(`oauth.consent.scopes.${scope}.label`) : scope}
            </p>
            {isKnown(scope) ? (
              <p className="text-sm text-muted-foreground">
                {t(`oauth.consent.scopes.${scope}.description`)}
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
