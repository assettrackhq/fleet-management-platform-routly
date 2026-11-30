import { ExternalLink, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ClientMark } from '../components/ClientMark';
import type { PublicClient } from './hooks';
import { httpsHost, redirectTarget } from './hosts';

/**
 * Who is asking, as far as the request can prove it.
 *
 * The name, logo and website come from the client's own metadata document, so
 * an app can call itself anything — "Claude" included. What it cannot fake is
 * where its metadata document lives (the `client_id`, when that is a URL) and
 * where the browser is sent next (`redirect_uri`, checked against that
 * document by the server). Those two are always shown, and the name is marked
 * as the app's own claim.
 */

interface ClientIdentityProps {
  client: PublicClient;
  clientId: string;
  redirectUri: string | null;
}

export function ClientIdentity({ client, clientId, redirectUri }: ClientIdentityProps) {
  const { t } = useTranslation();
  const name = client.name || t('oauth.consent.unknownClient');
  const website = httpsHost(client.uri);
  const identity = httpsHost(clientId);
  const returnsTo = redirectTarget(redirectUri);

  return (
    <div className="space-y-3 border-b border-border px-6 py-5">
      <div className="flex items-center gap-4">
        <ClientMark name={name} icon={client.icon} className="size-12" />
        <div className="min-w-0">
          <h1 className="text-lg font-semibold text-foreground text-balance">
            {t('oauth.consent.title', { client: name })}
          </h1>
          <p className="text-sm text-muted-foreground">{t('oauth.consent.subtitle')}</p>
          {website && client.uri ? (
            <a
              href={client.uri}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              {website}
              <ExternalLink className="size-3" aria-label={t('oauth.consent.website')} />
            </a>
          ) : null}
        </div>
      </div>

      <p className="flex items-start gap-2 text-xs text-muted-foreground">
        <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden="true" />
        {t('oauth.consent.unverifiedName')}
      </p>

      {identity || returnsTo ? (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs">
          {identity ? (
            <>
              <dt className="text-muted-foreground">{t('oauth.consent.identity')}</dt>
              <dd className="truncate font-medium text-foreground">{identity}</dd>
            </>
          ) : null}
          {returnsTo ? (
            <>
              <dt className="text-muted-foreground">{t('oauth.consent.returnsTo')}</dt>
              <dd className="truncate font-medium text-foreground">{returnsTo}</dd>
            </>
          ) : null}
        </dl>
      ) : null}
    </div>
  );
}
