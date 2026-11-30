import { EventDomain, Severity, TriggerType } from '@prisma/client';
import { vi } from 'vitest';

// Mock Prisma Client
export function createMockPrisma(): {
  eventTypeConfig: {
    findMany: ReturnType<typeof vi.fn>;
    findFirst: ReturnType<typeof vi.fn>;
  };
  vehicle: {
    findMany: ReturnType<typeof vi.fn>;
  };
} {
  return {
    eventTypeConfig: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
    },
    vehicle: {
      findMany: vi.fn(),
    },
  };
}

// Event Type fixture factory
interface EventTypeOptions {
  id?: string;
  slug?: string;
  name?: string;
  domain?: EventDomain;
  triggerType?: TriggerType;
  triggerConfig?: Record<string, unknown>;
  outputConfig?: Record<string, unknown>;
  severity?: Severity;
  isActive?: boolean;
}

export function createEventType(options: EventTypeOptions = {}) {
  const {
    id = 'event-type-1',
    slug = 'speeding',
    name = 'Speeding',
    domain = EventDomain.ECO_DRIVING,
    triggerType = TriggerType.THRESHOLD,
    triggerConfig = { field: 'speed', operator: 'gt', value: 90 },
    outputConfig = {},
    severity = Severity.MEDIUM,
    isActive = true,
  } = options;

  return {
    id,
    slug,
    name,
    triggerType,
    triggerConfig,
    outputConfig,
    severity,
    isActive,
    organizationId: null,
    domain,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}
