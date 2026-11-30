import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Integration tests each build the full Fastify app and share ONE database
// (Postgres + Redis + ClickHouse). Running the files in parallel forks makes the
// per-file beforeAll (app build + DB reset) contend for connections and time out,
// so we run them serially with a generous hook timeout. Gated at runtime on
// RUN_INTEGRATION_TESTS, against TEST_DATABASE_URL/DATABASE_URL.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/test/integration/**/*.test.ts'],
    globalSetup: ['src/test/integration/globalSetup.ts'],
    fileParallelism: false,
    hookTimeout: 60_000,
    testTimeout: 30_000,
    /**
     * `app.ts` imports `dotenv/config`, so a developer's own `apps/backend/.env`
     * is loaded into every integration run — and the committed example of that
     * file carries `SKIP_ADMIN_CHECK=true`, which turns `requireManager` into a
     * no-op. The whole suite passed locally while three RBAC cases failed in
     * CI, because locally the guard they exercise was not running.
     *
     * Pinned off here rather than deleted from `.env`, which is the developer's
     * file to keep. dotenv does not overwrite a variable that is already set,
     * so this wins.
     */
    env: {
      SKIP_ADMIN_CHECK: 'false',
      // Uploaded receipts land in a throwaway directory, not in the checkout's
      // own `storage/`, where a test run would leave files behind for git to
      // see and the next run to trip over.
      STORAGE_DIR: mkdtempSync(path.join(tmpdir(), 'routly-integration-storage-')),
    },
  },
});
