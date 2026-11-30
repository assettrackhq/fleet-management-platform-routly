export interface Camera {
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
}

const CAMERA_STORAGE_PREFIX = 'routly:map-camera:';

export function readCamera(key: string | undefined): Camera | null {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(CAMERA_STORAGE_PREFIX + key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { center, zoom } = parsed as Partial<Camera>;
    if (!Array.isArray(center) || center.length !== 2) return null;
    if (!center.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
    if (typeof zoom !== 'number' || !Number.isFinite(zoom)) return null;
    return { center: center as [number, number], zoom, bearing: 0, pitch: 0 };
  } catch {
    // Private browsing, disabled storage, or a value written by an older
    // version. The default camera is a fine answer.
    return null;
  }
}

export function writeCamera(key: string | undefined, camera: Camera): void {
  if (!key) return;
  try {
    localStorage.setItem(
      CAMERA_STORAGE_PREFIX + key,
      JSON.stringify({ center: camera.center, zoom: camera.zoom })
    );
  } catch {
    // Not being able to remember the view is not worth an error.
  }
}
