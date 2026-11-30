/**
 * Test setup utilities for API integration tests
 *
 * Uses SQLite for fast test database (via Prisma)
 * Provides helper functions for building test app and seeding data
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { createPrismaClient } from '../lib/prismaClient.js';

// Bound the Prisma connection pool for tests. The integration suite builds the
// full app per file (each with its own pool); with the default pool size,
// running several files would exhaust Postgres `max_connections`. Pin a small
// pool on the test DB URLs so the serial suite never starves connections.
function boundTestPoolUrl(url: string | undefined): string | undefined {
  if (!url || url.includes('connection_limit=')) return url;
  return `${url + (url.includes('?') ? '&' : '?')}connection_limit=5`;
}
process.env.DATABASE_URL = boundTestPoolUrl(process.env.DATABASE_URL);
if (process.env.TEST_DATABASE_URL) {
  process.env.TEST_DATABASE_URL = boundTestPoolUrl(process.env.TEST_DATABASE_URL);
}

// Test Prisma client - will be initialized in setupTestDb
let testPrisma: PrismaClient | null = null;
let testApp: FastifyInstance | null = null;

/**
 * Get test Prisma client
 */
export function getTestPrisma(): PrismaClient {
  if (!testPrisma) {
    throw new Error('Test Prisma not initialized. Call setupTestDb() first.');
  }
  return testPrisma;
}

/**
 * Get test app instance
 */
export function getTestApp(): FastifyInstance {
  if (!testApp) {
    throw new Error('Test app not initialized. Call setupTestApp() first.');
  }
  return testApp;
}

/**
 * Setup test database with fresh schema
 */
export async function setupTestDb(): Promise<PrismaClient> {
  // Use test database URL or in-memory SQLite
  const dbUrl = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;

  // Prisma 7 has no `datasources` override: the connection comes from the
  // adapter, which reads DATABASE_URL, so point that at the test database.
  process.env.DATABASE_URL = dbUrl;
  testPrisma = createPrismaClient({
    log: process.env.DEBUG_PRISMA ? ['query', 'error'] : ['error'],
  });

  await testPrisma.$connect();
  return testPrisma;
}

/**
 * Clean up all test data
 */
export async function cleanupTestData(): Promise<void> {
  if (!testPrisma) return;

  // Delete in reverse order of dependencies
  await testPrisma.event.deleteMany();
  await testPrisma.activity.deleteMany({ where: { type: 'trip' } });
  await testPrisma.vehicle.deleteMany();
  await testPrisma.driver.deleteMany();
  await testPrisma.group.deleteMany();
  await testPrisma.geofence.deleteMany();
  await testPrisma.user.deleteMany();
  // Keep organizations and event configs for tests
}

/**
 * Close test database connection
 */
export async function teardownTestDb(): Promise<void> {
  if (testPrisma) {
    await testPrisma.$disconnect();
    testPrisma = null;
  }
}

/**
 * Setup test Fastify app
 * Mocks external services (Redis, ClickHouse) for unit-like integration tests
 */
export async function setupTestApp(): Promise<FastifyInstance> {
  // Import buildApp dynamically to avoid circular deps
  const { buildApp } = await import('../app.js');

  // Build app with test config
  testApp = await buildApp({
    logger: false, // Disable logging in tests
    trustProxy: false,
  });

  return testApp;
}

/**
 * Close test app
 */
export async function teardownTestApp(): Promise<void> {
  if (testApp) {
    await testApp.close();
    testApp = null;
  }
}
