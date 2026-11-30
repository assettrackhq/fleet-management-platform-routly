/**
 * Telling the app's own camera moves apart from the viewer's.
 *
 * A map that frames its own contents cannot also read every camera event as
 * "the viewer has taken over": `fitBounds`, `easeTo` and `flyTo` fire
 * `movestart`, `zoomstart` and friends exactly as a drag or a scroll does. A
 * fleet map that turns auto-fit off on `zoomstart` therefore turns it off
 * during its own first fit, before anyone has touched anything.
 *
 * MapLibre's camera methods take an `eventData` argument that is merged into
 * every event the move produces. Passing this marks the moves we asked for.
 *
 * Deliberately not `originalEvent`: the zoom buttons and "find my location" in
 * `MapControls` are programmatic too, and they are the viewer acting through
 * our own chrome. What separates the two is who decided to move, not what
 * dispatched the event.
 */
export const APP_CAMERA_MOVE = { appCameraMove: true } as const;

interface CameraMoveEvent {
  appCameraMove?: boolean;
}

/**
 * False for the camera moves the app makes on its own behalf.
 *
 * Takes the whole MapLibre event rather than a `CameraMoveEvent`: an interface
 * of nothing but optional properties is a weak type, and TypeScript rejects a
 * listener typed with one where MapLibre asks for `MapMovementEvent`.
 */
export function isUserCameraMove(event: object): boolean {
  return (event as CameraMoveEvent).appCameraMove !== true;
}
