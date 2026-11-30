// ============================================
// Type Definitions (matching Prisma schema enums)
// ============================================

type TriggerType =
  | 'THRESHOLD'
  | 'RANGE'
  | 'DURATION'
  | 'GEOFENCE'
  | 'SENSOR_VALUE'
  | 'SENSOR_LEAP'
  | 'DIGITAL_INPUT'
  | 'EXPRESSION';

type EventDomain = 'GENERAL' | 'TRIPS' | 'FUEL' | 'ECO_DRIVING' | 'MAINTENANCE' | 'GEOFENCES';

type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

// ============================================
// Event Type Configuration Interface
// ============================================

interface EventTypeDefinition {
  slug: string;
  name: string;
  description?: string;
  triggerType: TriggerType;
  triggerConfig: Record<string, unknown>;
  outputConfig: Record<string, unknown>;
  severity: Severity;
  stateMode?: string;
  displayConfig?: Record<string, unknown>;
}

export interface CategoryDefinition {
  slug: string;
  name: string;
  description?: string;
  domain: EventDomain;
  eventTypes: EventTypeDefinition[];
  /**
   * Reseeds enforce the trigger side but never touch what the operator may
   * have edited: name, description and display stay theirs. Only the
   * system-states category opts in; the rest keep the old overwrite behaviour.
   */
  preserveDisplay?: boolean;
}
