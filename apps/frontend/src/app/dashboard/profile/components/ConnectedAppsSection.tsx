import { ErrorState } from '@routly/ui';
import { formatDistanceToNow } from 'date-fns';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ClientMark } from '@/app/oauth/components/ClientMark';
import { Button, Card, DeleteConfirmModal, Spinner } from '@/components/ui';
import { useDateLocale } from '@/hooks';
import { parseDate } from '@/lib/formatters';
import { useConnectedApps, useRevokeConnectedApp } from '../connectedAppsHooks';

/**
 * The AI agents and other apps this person has let act for them.
 *
 * Connecting an agent is a few clicks in a consent screen; without this list
 * the only way to take it back would be to wait a month for its refresh token
 * to run out. Disconnecting kills the app's tokens at once.
 */
export function ConnectedAppsSection() {
  const { t } = useTranslation();
  const dateLocale = useDateLocale();
  const { data: apps, isLoading, isError, refetch } = useConnectedApps();
  const revoke = useRevokeConnectedApp();
  const [revoking, setRevoking] = useState<{ id: string; name: string } | null>(null);

  const handleRevoke = async () => {
    if (!revoking) return;
    try {
      await revoke.mutateAsync(revoking.id);
      toast.success(t('oauth.connectedApps.disconnected'));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t('oauth.connectedApps.disconnectFailed')
      );
    }
    setRevoking(null);
  };

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="border-b border-border px-6 py-4">
        <h2 className="text-base font-semibold text-foreground">
          {t('oauth.connectedApps.title')}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{t('oauth.connectedApps.hint')}</p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-10">
          <Spinner />
        </div>
      ) : isError ? (
        <ErrorState
          title={t('oauth.connectedApps.loadFailed')}
          className="rounded-none border-0 py-8 shadow-none"
          action={
            <Button type="button" variant="secondary" onClick={() => refetch()}>
              {t('profile.tryAgain')}
            </Button>
          }
        />
      ) : !apps?.length ? (
        <p className="px-6 py-6 text-sm text-muted-foreground">{t('oauth.connectedApps.empty')}</p>
      ) : (
        <ul className="divide-y divide-border">
          {apps.map((app) => {
            const name = app.name || t('oauth.connectedApps.unnamed');
            const connected = parseDate(app.createdAt);
            return (
              <li key={app.id} className="flex items-center gap-4 px-6 py-4">
                <ClientMark name={name} icon={app.icon} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {app.scopes
                      .map((scope) => t(`oauth.consent.scopes.${scope}.label`, scope))
                      .join(' · ')}
                    {connected
                      ? ` · ${t('oauth.connectedApps.connectedOn', {
                          when: formatDistanceToNow(connected, {
                            addSuffix: true,
                            locale: dateLocale,
                          }),
                        })}`
                      : null}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setRevoking({ id: app.id, name })}
                  disabled={revoke.isPending}
                  aria-label={t('oauth.connectedApps.disconnectLabel', { name })}
                >
                  {t('oauth.connectedApps.disconnect')}
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <DeleteConfirmModal
        isOpen={revoking !== null}
        onClose={() => setRevoking(null)}
        onConfirm={() => void handleRevoke()}
        title={t('oauth.connectedApps.disconnectLabel', { name: revoking?.name ?? '' })}
        message={t('oauth.connectedApps.disconnectMessage')}
        confirmLabel={t('oauth.connectedApps.disconnect')}
        cancelLabel={t('common.cancel')}
        isLoading={revoke.isPending}
      />
    </Card>
  );
}
