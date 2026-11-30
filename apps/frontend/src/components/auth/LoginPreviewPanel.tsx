import { FileBarChart, Fuel, LayoutDashboard, Route } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

/**
 * Decorative panel beside the sign-in card, sketching what the product opens
 * onto. Carries no live data, so it renders fine without a session.
 *
 * It is drawn on `--brand-surface`, not on `--primary`. `--primary` inverts
 * with the mode so a button's label can stay legible on it, and a panel this
 * size cannot follow that: in dark mode it turned into a bright mint slab, the
 * one lit object on a near-black page. `--brand-surface` is the deep green in
 * both modes — see the note on it in `@routly/tokens`.
 *
 * Everything inside is a wash of the panel's own foreground rather than of
 * `white`, for the same reason: white over a deep green lightens it, white over
 * a bright mint does nothing. There were seven different white alphas in here;
 * there are now three, named below, and each says what it separates.
 */
const PAGES = [
  { key: 'map', labelKey: 'auth.pages.map', icon: LayoutDashboard, active: true },
  { key: 'trips', labelKey: 'auth.pages.trips', icon: Route, active: false },
  { key: 'fuel', labelKey: 'auth.pages.fuel', icon: Fuel, active: false },
  { key: 'reports', labelKey: 'auth.pages.reports', icon: FileBarChart, active: false },
] as const;

/** A chip or the tray behind the rows: present, but below the text. */
const WASH = 'bg-brand-surface-foreground/10';
/** The row you are on. */
const WASH_ACTIVE = 'bg-brand-surface-foreground/16 border-brand-surface-foreground/30';
/** The rows you are not. */
const WASH_QUIET = 'bg-brand-surface-foreground/5 border-brand-surface-foreground/12';

export function LoginPreviewPanel() {
  const { t } = useTranslation();

  return (
    <section className="hidden rounded-lg bg-brand-surface px-6 py-8 text-brand-surface-foreground shadow-xl lg:flex lg:px-8">
      <div className="flex w-full flex-col justify-center gap-10">
        <div className="space-y-5">
          <span
            className={cn(
              'inline-flex items-center rounded-md px-3 py-1 text-xs font-medium',
              WASH
            )}
          >
            Asset Track
          </span>
          <p className="max-w-lg text-4xl font-semibold leading-tight tracking-tight text-balance">
            {t('auth.tagline')}
          </p>
        </div>

        <div className={cn('rounded-md p-4', WASH)}>
          <div className="space-y-2">
            {PAGES.map((page) => {
              const Icon = page.icon;
              return (
                <div
                  key={page.key}
                  className={cn(
                    'flex items-center justify-between rounded-md border px-4 py-3',
                    page.active ? WASH_ACTIVE : cn(WASH_QUIET, 'text-brand-surface-foreground/70')
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    <span className="text-sm font-medium">{t(page.labelKey as never)}</span>
                  </div>
                  {page.active ? (
                    <span className={cn('rounded-md px-2.5 py-0.5 text-xs font-medium', WASH)}>
                      {t('auth.live')}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
