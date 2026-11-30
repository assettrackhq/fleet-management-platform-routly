import { useUserPreferences } from '@/hooks';
import { useTheme } from '@/hooks/useTheme';
import { isDarkMapStyle, type MapStylePreference, resolveMapStyleUrl } from '@/lib/mapStyle';

/**
 * The basemap the viewer should see: their stored preference, resolved against
 * the active theme.
 *
 * Exposed on its own because anything drawn *over* the map — route lines,
 * markers, halos — has to know whether the ground is dark before the map
 * exists, and MapLibre paints on a canvas where a CSS variable cannot reach.
 */
export function useMapAppearance() {
  const { resolvedTheme } = useTheme();
  const { data: prefs } = useUserPreferences();
  const preference = prefs?.mapStyle as MapStylePreference | undefined;

  return {
    mapStyle: resolveMapStyleUrl(preference, resolvedTheme),
    isDarkMap: isDarkMapStyle(preference, resolvedTheme),
  };
}
