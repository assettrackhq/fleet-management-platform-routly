/**
 * How a trip is drawn on the map.
 *
 * A single fixed colour cannot serve both basemaps: the old #6b7280 route was
 * grey on the dark style's grey, which erased the trip. Every line therefore
 * gets a casing in the opposite direction from the ground it sits on, which is
 * what keeps it readable over roads, water and satellite alike.
 *
 * These are literal hex values on purpose — MapLibre paints on a canvas and
 * cannot read a CSS custom property.
 */

import { getRouteColors, ROUTE_ENDPOINTS, ROUTE_WIDTHS, type RouteColors } from '@routly/shared';

export { getRouteColors, ROUTE_ENDPOINTS, ROUTE_WIDTHS, type RouteColors };
