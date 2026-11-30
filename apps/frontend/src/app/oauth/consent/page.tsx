import { ErrorState } from '@routly/ui';
import { Building2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { Button, Card, Logo, Spinner } from '@/components/ui';
import { useUserProfile } from '@/hooks';
import { ClientIdentity } from './ClientIdentity';
import { useAuthorizationRequest, useConsentDecision, usePublicClient } from './hooks';
import { ScopeList } from './ScopeList';

/**
 * Where a person decides whether an AI agent may act for them.
 *
 * The OAuth provider sends the browser here, signed in, with the request in a
 * signed query. The page says who is asking (`ClientIdentity`: what the app
 * claims, and the hosts it cannot fake), what it will be able to do, and in
 * which organisation; Allow and
 * Deny post the decision and the server answers with where to go next — the
 * agent's redirect URI, with a code or with `access_denied`.
 */
export default function ConsentPage() {
  const { t } = useTranslation();
  const request = useAuthorizationRequest();
  const client = usePublicClient(request.clientId);
  const { data: profile } = useUserProfile();
  const decide = useConsentDecision();

  if (!request.clientId || !request.signed) {
    return (
      <ConsentFrame>
        <ErrorState title={t('oauth.consent.invalidRequest')} />
      </ConsentFrame>
    );
  }

  if (client.isLoading) {
    return (
      <ConsentFrame>
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      </ConsentFrame>
    );
  }

  if (client.isError || !client.data) {
    return (
      <ConsentFrame>
        <ErrorState title={t('oauth.consent.loadFailed')} />
      </ConsentFrame>
    );
  }

  const busy = decide.isPending;

  return (
    <ConsentFrame>
      <Card className="gap-0 overflow-hidden py-0">
        <ClientIdentity
          client={client.data}
          clientId={request.clientId}
          redirectUri={request.redirectUri}
        />

        <div className="space-y-5 px-6 py-5">
          <div>
            <h2 className="mb-3 text-sm font-semibold text-foreground">
              {t('oauth.consent.wants')}
            </h2>
            <ScopeList scopes={request.scopes} />
          </div>

          {profile ? (
            <div className="flex gap-3 rounded-md border border-border bg-muted/40 px-4 py-3">
              <Building2
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0 text-sm">
                <p className="font-medium text-foreground">
                  {t('oauth.consent.organisation')}: {profile.organization?.name}
                </p>
                <p className="text-muted-foreground">
                  {t('oauth.consent.actsIn', { org: profile.organization?.name ?? '' })}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t('oauth.consent.signedInAs', { email: profile.email })}
                </p>
              </div>
            </div>
          ) : null}

          {decide.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {decide.error instanceof Error ? decide.error.message : t('oauth.consent.failed')}
            </p>
          ) : null}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => decide.mutate(false)}
            >
              {busy && decide.variables === false
                ? t('oauth.consent.denying')
                : t('oauth.consent.deny')}
            </Button>
            <Button type="button" disabled={busy} onClick={() => decide.mutate(true)}>
              {busy && decide.variables === true
                ? t('oauth.consent.allowing')
                : t('oauth.consent.allow')}
            </Button>
          </div>

          <p className="text-xs text-muted-foreground">{t('oauth.consent.revokeHint')}</p>
        </div>
      </Card>
    </ConsentFrame>
  );
}

function ConsentFrame({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-6 px-4 py-6 sm:py-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Logo size="lg" />
            <span className="text-lg font-bold text-foreground">{t('common.brand')}</span>
          </div>
          <LanguageSwitcher />
        </div>
        {children}
      </div>
    </div>
  );
}
