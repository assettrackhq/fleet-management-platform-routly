/**
 * Test setup utilities for API integration tests
 *
 * Uses SQLite for fast test database (via Prisma)
 * Provides helper functions for building test app and seeding data
 */

import { afterAll, beforeAll, beforeEach } from 'vitest';
import { cleanupTestData, setupTestDb, teardownTestDb } from './testDb.js';

export * from './setupFixtures.js';
export * from './testDb.js';

/**
 * Standard test lifecycle hooks
 */
export function useTestLifecycle() {
  beforeAll(async () => {
    await setupTestDb();
  });

  beforeEach(async () => {
    await cleanupTestData();
  });

  afterAll(async () => {
    await teardownTestDb();
  });
}
