import { afterEach, expect, it, vi } from 'vitest';

vi.mock('@/lib/config', () => ({ API_URL: 'https://api.test' }));
vi.mock('@/lib/auth', () => ({
  getSessionCookie: vi.fn(async () => 'session=mobile'),
  authClient: { $store: { atoms: { session: { get: () => ({ refetch: vi.fn() }) } } } },
}));

const { reportsApi } = await import('./reports');

afterEach(() => vi.unstubAllGlobals());

it('loads report templates from the supported collection endpoint', async () => {
  const response = { data: [], count: 0, organizationTimeZone: 'Europe/Warsaw' };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      if (new URL(request.url).pathname !== '/v1/reports/templates' || request.method !== 'GET') {
        return Response.json({ title: 'Not Found' }, { status: 404 });
      }
      return Response.json(response);
    })
  );

  await expect(reportsApi.getTemplates()).resolves.toEqual(response);
});
