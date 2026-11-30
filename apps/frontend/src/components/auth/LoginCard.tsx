import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui';
import { useAuthProviders } from '@/hooks';
import { LoginForm } from './LoginForm';
import { SsoButton } from './SsoButton';

export function LoginCard() {
  const { t } = useTranslation();
  const providers = useAuthProviders();

  return (
    <Card className="overflow-hidden rounded-lg bg-card/95 shadow-xl backdrop-blur-xs gap-0">
      <div className="space-y-5 border-b border-border px-6 py-6 sm:px-8">
        <span className="inline-flex items-center gap-1.5 rounded-md border border-accent/20 bg-accent/5 px-3 py-1 text-xs font-medium text-accent">
          <ShieldCheck className="h-3.5 w-3.5" />
          {t('auth.secureAccess')}
        </span>
        <div className="space-y-2">
          <h2 className="text-3xl font-semibold tracking-tight text-foreground text-balance">
            {t('auth.welcome')}
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">
            {t('auth.subtitle')}
          </p>
        </div>
      </div>

      <div className="space-y-6 px-6 py-6 sm:px-8">
        <LoginForm />

        {/* Only when a deployment has an identity provider. A button for one
            nobody configured is worse than no button. */}
        {providers.sso.enabled ? (
          <SsoButton providerId={providers.sso.providerId} name={providers.sso.name} />
        ) : null}

        <p className="text-xs leading-relaxed text-muted-foreground">{t('auth.inviteOnly')}</p>

        <div className="flex flex-col gap-2 border-t border-border pt-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span>
            {t('auth.needHelp')}{' '}
            <a
              href="mailto:support@routly.app"
              className="underline underline-offset-2 hover:text-foreground"
            >
              support@routly.app
            </a>
          </span>
          <a
            href="https://routly.app"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-foreground"
          >
            {t('auth.developedBy')}
          </a>
        </div>
      </div>
    </Card>
  );
}
