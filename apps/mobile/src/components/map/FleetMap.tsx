import type { FleetMapProps } from './types';
import { WebMapFallback } from './WebMapFallback';

/**
 * The fleet map, as the web build draws it — which is to say, not as a map.
 *
 * MapLibre's React Native bindings are native-only, so iOS and Android load
 * `FleetMap.native.tsx` instead and this file never reaches a phone. Keeping
 * the two apart by file rather than by a runtime `Platform.OS` check is what
 * lets the native one import MapLibre with its types: the web bundle never
 * resolves the module at all.
 */
export function FleetMap(props: FleetMapProps) {
  return <WebMapFallback {...props} />;
}
