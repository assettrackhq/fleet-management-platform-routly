import { ErrorState } from '@routly/ui';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Select } from '@/app/dashboard/components/Select';
import { Button, Card, Spinner } from '@/components/ui';
import { useUpdateUserPreferences, useUserPreferences } from '@/hooks';
import { type ThemeMode, useTheme } from '@/hooks/useTheme';
import type { MapStylePreference } from '@/lib/mapStyle';
import { THEME_OPTIONS as PALETTE_OPTIONS } from '@/lib/themes';

/** Order only; the words come from the locale files. */
const THEME_OPTIONS: { value: ThemeMode; key: 'Light' | 'Dark' | 'System' }[] = [
  { value: 'light', key: 'Light' },
  { value: 'dark', key: 'Dark' },
  { value: 'system', key: 'System' },
];

const MAP_STYLES: { value: MapStylePreference; key: 'Auto' | 'Light' | 'Dark' | 'Satellite' }[] = [
  { value: 'auto', key: 'Auto' },
  { value: 'light', key: 'Light' },
  { value: 'dark', key: 'Dark' },
  { value: 'satellite', key: 'Satellite' },
];

/** The palettes the product ships, so their names can live in the locale files. */
const PALETTE_IDS = ['default', 'ocean', 'indigo', 'amber', 'crimson', 'slate'] as const;

function isKnownPalette(id: string): id is (typeof PALETTE_IDS)[number] {
  return (PALETTE_IDS as readonly string[]).includes(id);
}

export function AppearanceSettings() {
  const { t } = useTranslation();
  const { theme, setTheme, resolvedTheme, palette, setPalette } = useTheme();
  const { data: prefs, isLoading, isError, refetch } = useUserPreferences();
  const updatePrefs = useUpdateUserPreferences();

  const mapStyle = (prefs?.mapStyle as MapStylePreference | undefined) ?? 'auto';

  const mapStyleOptions = MAP_STYLES.map((option) => ({
    value: option.value,
    label: t(`settings.appearance.map${option.key}`),
  }));

  const handleMapStyleChange = async (value: string) => {
    const next = value as MapStylePreference;
    try {
      await updatePrefs.mutateAsync({ mapStyle: next });
      toast.success(t('settings.appearance.mapUpdated'));
    } catch {
      toast.error(t('settings.appearance.mapFailed'));
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner />
      </div>
    );
  }

  if (isError || !prefs) {
    return (
      <ErrorState
        title={t('settings.appearance.loadFailed')}
        action={
          <Button type="button" onClick={() => refetch()}>
            {t('settings.appearance.retry')}
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden gap-0 py-0">
        <div className="px-6 py-4 border-b border-border">
          <h3 className="text-base font-semibold text-foreground">
            {t('settings.appearance.themeTitle')}
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            {t('settings.appearance.themeResolved', {
              // The value itself is a word on the page, so it is translated
              // too — "Сейчас применена: dark" is half a sentence.
              theme: t(
                resolvedTheme === 'dark'
                  ? 'settings.appearance.themeDark'
                  : 'settings.appearance.themeLight'
              ),
            })}
          </p>
        </div>
        <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
          {THEME_OPTIONS.map((option) => {
            const active = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setTheme(option.value)}
                className={`text-left p-3 rounded-md border transition-colors ${
                  active ? 'border-accent bg-accent/10' : 'border-border hover:bg-secondary/40'
                }`}
                aria-pressed={active}
              >
                <div className="text-sm font-medium text-foreground">
                  {t(`settings.appearance.theme${option.key}`)}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {t(`settings.appearance.theme${option.key}Hint`)}
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="overflow-hidden gap-0 py-0">
        <div className="px-6 py-4 border-b border-border">
          <h3 className="text-base font-semibold text-foreground">
            {t('settings.appearance.colourTitle')}
          </h3>
          <p className="text-xs text-muted-foreground mt-1">
            {t('settings.appearance.colourHint')}
          </p>
        </div>
        {/* One column on the narrowest phones, as the theme selector above
            already does. Two columns at 360px left each swatch about 110px
            for its text and clipped the palette's own name. */}
        <div className="grid grid-cols-1 gap-2 p-4 xs:grid-cols-2 lg:grid-cols-3">
          {PALETTE_OPTIONS.map((option) => {
            const active = palette === option.id;
            const swatch = resolvedTheme === 'dark' ? option.swatchDark : option.swatchLight;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setPalette(option.id)}
                aria-pressed={active}
                className={`flex items-center gap-3 rounded-md border p-3 text-left transition-colors ${
                  active
                    ? 'border-accent bg-secondary/60'
                    : 'border-border hover:border-accent/40 hover:bg-secondary/30'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="size-6 shrink-0 rounded-full border border-border"
                  style={{ backgroundColor: swatch }}
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {isKnownPalette(option.id) ? t(`settings.palettes.${option.id}`) : option.title}
                  </span>
                  {/* Wraps rather than truncates: the hint is the sentence that
                      says what the palette does, and "Red brand, semantic red
                      unto…" says nothing. The name above it still truncates —
                      a long custom one belongs on a single line. */}
                  <span className="block line-clamp-2 text-xs text-muted-foreground">
                    {isKnownPalette(option.id)
                      ? t(`settings.palettes.${option.id}Hint`)
                      : option.hint}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="overflow-hidden gap-0 py-0">
        <div className="px-6 py-4 border-b border-border">
          <h3 className="text-base font-semibold text-foreground">
            {t('settings.appearance.mapTitle')}
          </h3>
          <p className="text-xs text-muted-foreground mt-1">{t('settings.appearance.mapHint')}</p>
        </div>
        <div className="p-4">
          <Select
            value={mapStyle}
            onChange={handleMapStyleChange}
            options={mapStyleOptions}
            disabled={updatePrefs.isPending}
          />
        </div>
      </Card>
    </div>
  );
}
