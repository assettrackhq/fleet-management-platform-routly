import { ErrorState } from '@routly/ui';
import { formatDistanceToNow, type Locale } from 'date-fns';
import { MonitorSmartphone } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Badge, Button, Card, DeleteConfirmModal, Spinner } from '@/components/ui';
import { useDateLocale } from '@/hooks';
import { parseDate } from '@/lib/formatters';
import { useActiveSessions, useRevokeOtherSessions, useRevokeSession } from '../hooks';
import { describeUserAgent } from '../utils';

/** date-fns 4 throws on an invalid date; a bad session timestamp should not
 *  take the profile page down with it. */
const formatRelative = (value: string | null | undefined, locale: Locale) => {
  const date = parseDate(value);
  return date ? formatDistanceToNow(date, { addSuffix: true, locale }) : null;
};

/**
 * Where this account is signed in.
 *
 * Sessions last a week and nothing showed them, so a browser left open on a
 * shared machine stayed signed in with no way to notice, let alone end it.
 */

interface SessionsSectionProps {
  /** The session doing the looking, so it can be labelled and not offered for revocation. */
  currentSessionToken?: string;
}

export function SessionsSection({ currentSessionToken }: SessionsSectionProps) {
  const { t } = useTranslation();
  const dateLocale = useDateLocale();
  const { data: sessions, isLoading, isError, refetch } = useActiveSessions();
  const revokeSession = useRevokeSession();
  const revokeOthers = useRevokeOtherSessions();
  /** What the dialog is asking about: one session, or every one but this. */
  const [ending, setEnding] = useState<{ token: string; device: string } | 'others' | null>(null);

  const others = (sessions ?? []).filter((session) => session.token !== currentSessionToken);

  const handleRevoke = async (token: string) => {
    try {
      await revokeSession.mutateAsync(token);
      toast.success(t('profile.sessionEnded'));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('profile.sessionEndFailed'));
    }
  };

  const handleRevokeOthers = async () => {
    try {
      await revokeOthers.mutateAsync();
      toast.success(t('profile.signedOutElsewhere'));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('profile.othersEndFailed'));
    }
  };

  const confirmEnd = async () => {
    if (ending === 'others') await handleRevokeOthers();
    else if (ending) await handleRevoke(ending.token);
    setEnding(null);
  };

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">{t('profile.sessionsTitle')}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{t('profile.sessionsHint')}</p>
        </div>
        {others.length > 0 && (
          <Button
            type="button"
            variant="secondary"
            onClick={() => setEnding('others')}
            disabled={revokeOthers.isPending}
          >
            {revokeOthers.isPending ? t('profile.signingOut') : t('profile.signOutOthers')}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-10">
          <Spinner />
        </div>
      ) : isError ? (
        <ErrorState
          title={t('profile.sessionsFailed')}
          className="rounded-none border-0 py-8 shadow-none"
          action={
            <Button type="button" variant="secondary" onClick={() => refetch()}>
              {t('profile.tryAgain')}
            </Button>
          }
        />
      ) : (
        <ul className="divide-y divide-border">
          {(sessions ?? []).map((session) => {
            const isCurrent = session.token === currentSessionToken;
            return (
              <li key={session.id} className="flex items-center gap-4 px-6 py-4">
                <MonitorSmartphone className="h-4 w-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-medium text-foreground">
                    <span className="truncate">{describeUserAgent(session.userAgent)}</span>
                    {isCurrent && <Badge variant="secondary">{t('profile.thisDevice')}</Badge>}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {session.ipAddress || t('profile.addressNotRecorded')} ·{' '}
                    {t('profile.sessionTimes', {
                      created:
                        formatRelative(session.createdAt, dateLocale) ?? t('profile.unknownTime'),
                      expires:
                        formatRelative(session.expiresAt, dateLocale) ?? t('profile.unknownTime'),
                    })}
                  </p>
                </div>
                {!isCurrent && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setEnding({
                        token: session.token,
                        device: describeUserAgent(session.userAgent),
                      })
                    }
                    disabled={revokeSession.isPending}
                  >
                    {t('profile.endSession')}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <DeleteConfirmModal
        isOpen={ending !== null}
        onClose={() => setEnding(null)}
        onConfirm={() => void confirmEnd()}
        title={ending === 'others' ? t('profile.signOutOthers') : t('profile.endSessionTitle')}
        message={
          ending === 'others'
            ? t('profile.signOutOthersMessage')
            : t('profile.endSessionMessage', { device: ending?.device ?? '' })
        }
        confirmLabel={
          ending === 'others' ? t('profile.signOutOthersConfirm') : t('profile.endSession')
        }
        cancelLabel={t('common.cancel')}
        isLoading={revokeSession.isPending || revokeOthers.isPending}
      />
    </Card>
  );
}
