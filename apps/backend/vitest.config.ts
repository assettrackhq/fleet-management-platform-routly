import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // Integration tests build the full app (Postgres/Redis/ClickHouse) and share
    // one database, so they run via their own serial config
    // (vitest.integration.config.ts), not in the default parallel unit run.
    exclude: [...configDefaults.exclude, 'src/test/integration/**'],
    // Tests that flip NODE_ENV to production still load the whole config, and
    // production refuses to load without a real-looking auth secret.
    env: { BETTER_AUTH_SECRET: 'unit-tests-only-secret-0000000000000000' },
    /**
     * Vitest defaults to five seconds, which is a latency budget rather than a
     * correctness one — and these tests do not measure latency.
     *
     * Run on their own the 532 tests finish in five seconds total. Run the way
     * anyone actually runs them, `turbo run lint type-check test build` across
     * eight packages at once, four of the webhook-pipeline tests sat on the CPU
     * queue long enough to hit the default and fail. Nothing was wrong with
     * them; the suite was reporting how busy the machine was. CI runners are
     * slower and more contended than a laptop, so this was going to be a
     * recurring red build.
     */
    testTimeout: 20_000,
    hookTimeout: 20_000,
  },
});
