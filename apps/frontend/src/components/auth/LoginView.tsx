import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { Logo } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { LoginCard } from './LoginCard';
import { LoginPreviewPanel } from './LoginPreviewPanel';
import { ServerUnreachable } from './ServerUnreachable';

/**
 * Sign-in page, composed the way FleetTab's is: an ambient background, a
 * decorative preview panel and a single rounded card holding the form.
 * The mechanics stay Routly's own — email and password, not a one-time code.
 *
 * The validation floors live in `@routly/ui` with the console's; only the
 * words are the product's own, through i18n.
 */

/**
 * A single achromatic fall from the top, and nothing else.
 *
 * There were two brand-coloured blurs here as well, at 10% of `--primary` and
 * `--accent`. In light mode they were a faint wash; in dark mode `--primary` is
 * the bright mint, so they lit the page green behind a panel that was already
 * green — the one place in the product where the ground carries the brand,
 * which is the thing the palette was re-cut to stop. The panel is the brand
 * here; the room stays grey.
 */
function AmbientBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="absolute inset-x-0 top-0 h-64 bg-linear-to-b from-secondary to-transparent" />
    </div>
  );
}

export function LoginView() {
  const { t } = useTranslation();
  const { error, retry } = useAuth();

  // A session that could not be asked for is not a signed-out person: a form
  // here would take a password the server is not there to check.
  if (error) return <ServerUnreachable onRetry={retry} />;

  return (
    <div className="relative min-h-screen overflow-y-auto bg-background text-foreground">
      <h1 className="sr-only">{t('auth.welcome')}</h1>
      <AmbientBackdrop />

      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between pb-6">
          <div className="flex items-center gap-2.5">
            <Logo size="lg" />
            <span className="text-lg font-bold text-foreground">{t('common.brand')}</span>
          </div>
          <LanguageSwitcher />
        </div>

        <div className="flex flex-1 items-center">
          <div className="grid w-full gap-6 lg:grid-cols-2">
            <LoginPreviewPanel />
            <LoginCard />
          </div>
        </div>
      </div>
    </div>
  );
}
