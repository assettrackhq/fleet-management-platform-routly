import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { type RenderResult, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { createWrapper } from './utils';

/**
 * Mount a component that uses `Link`/`useNavigate` under a throwaway router.
 * Query state still comes from `createWrapper`, so MSW-backed hooks work.
 * `url` starts the history somewhere other than `/`, for a search string.
 */
export function renderWithRouter(ui: ReactElement, url = '/'): RenderResult {
  const rootRoute = createRootRoute();
  const testRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: '/',
    component: () => ui,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([testRoute]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
  return render(<RouterProvider router={router} />, { wrapper: createWrapper() });
}
