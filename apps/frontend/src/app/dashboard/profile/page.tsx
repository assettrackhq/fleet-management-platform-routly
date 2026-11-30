import { ErrorState } from '@routly/ui';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { Button, PageBody, PageHeader, Spinner } from '@/components/ui';
import { useDateLocale, useUserProfile } from '@/hooks';
import { authClient } from '@/lib/auth-client';
import {
  ConnectedAppsSection,
  PasswordSection,
  ProfileDetails,
  SessionsSection,
} from './components';

/**
 * Your account.
 *
 * What a person can decide for themselves, they decide here: the API serves
 * `update-user`, `change-password` and the session endpoints, so there is no
 * reason for read-only rows and a line telling you to ask an administrator to
 * change your password.
 */

export default function ProfilePage() {
  const { t } = useTranslation();
  const dateLocale = useDateLocale();
  const { data: profile, isLoading, isError, refetch } = useUserProfile();
  const { data: session } = authClient.useSession();

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Spinner />
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <PageBody narrow>
        <PageHeader title={t('profile.title')} />
        <ErrorState
          title={t('profile.loadFailed')}
          action={
            <Button type="button" onClick={() => refetch()}>
              {t('profile.tryAgain')}
            </Button>
          }
        />
      </PageBody>
    );
  }

  return (
    <PageBody narrow>
      <PageHeader title={t('profile.title')} />

      <div className="space-y-4">
        <ProfileDetails
          name={profile.name}
          email={profile.email}
          role={profile.role}
          organizationName={profile.organization?.name}
        />

        <PasswordSection />

        <SessionsSection currentSessionToken={session?.session?.token} />

        <ConnectedAppsSection />

        <p className="px-1 text-xs text-muted-foreground">
          {t('profile.memberSince', {
            date: format(new Date(profile.createdAt), 'd MMMM yyyy', { locale: dateLocale }),
          })}{' '}
          <span className="font-mono">{profile.id}</span>
        </p>
      </div>
    </PageBody>
  );
}
