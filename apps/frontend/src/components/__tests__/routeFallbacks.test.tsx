import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n';
import { routeFallbacks } from '../routeFallbacks';

function Broken(): never {
  throw new Error('boom');
}

function renderAt(path: string) {
  const rootRoute = createRootRoute();
  const dashboard = createRoute({
    getParentRoute: () => rootRoute,
    path: '/dashboard',
    component: () => <p>dashboard</p>,
  });
  const broken = createRoute({
    getParentRoute: () => rootRoute,
    path: '/broken',
    component: Broken,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([dashboard, broken]),
    history: createMemoryHistory({ initialEntries: [path] }),
    ...routeFallbacks,
  });
  return render(<RouterProvider router={router} />);
}

describe('router fallbacks', () => {
  it('answers an unknown address with translated text and a way back', async () => {
    renderAt('/dashboard/typo');

    expect(await screen.findByText(i18n.t('common.pageNotFound'))).toBeInTheDocument();
    expect(screen.queryByText('Not Found')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: i18n.t('common.goToDashboard') })).toHaveAttribute(
      'href',
      '/dashboard'
    );
  });

  it('answers a route render error with the error boundary fallback', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderAt('/broken');

    expect(await screen.findByText(i18n.t('common.somethingWentWrong'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: i18n.t('common.reloadPage') })).toBeInTheDocument();
    expect(screen.queryByText('Something went wrong!')).not.toBeInTheDocument();
    consoleError.mockRestore();
  });
});
