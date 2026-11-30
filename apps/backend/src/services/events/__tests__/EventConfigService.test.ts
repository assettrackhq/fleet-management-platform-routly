import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventConfigService } from '../EventConfigService.js';
import { createEventType, createMockPrisma } from './fixtures.js';

describe('EventConfigService', () => {
  let service: EventConfigService;
  let mockPrisma: ReturnType<typeof createMockPrisma>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma = createMockPrisma();
    service = new EventConfigService(mockPrisma as never);
  });

  describe('getAllEventTypes()', () => {
    it('returns all active event types', async () => {
      const types = [createEventType({ slug: 'speeding' }), createEventType({ slug: 'idle' })];
      mockPrisma.eventTypeConfig.findMany.mockResolvedValue(types);

      const result = await service.getAllEventTypes();

      expect(result).toHaveLength(2);
      expect(result.map((r) => r.slug)).toEqual(['speeding', 'idle']);
    });

    it('caches results on subsequent calls', async () => {
      mockPrisma.eventTypeConfig.findMany.mockResolvedValue([createEventType()]);

      await service.getAllEventTypes();
      await service.getAllEventTypes();

      expect(mockPrisma.eventTypeConfig.findMany).toHaveBeenCalledTimes(1);
    });

    it('respects isActive filter in query', async () => {
      mockPrisma.eventTypeConfig.findMany.mockResolvedValue([]);

      await service.getAllEventTypes();

      expect(mockPrisma.eventTypeConfig.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { isActive: true } })
      );
    });
  });

  describe('getEventType()', () => {
    it('returns event type by slug', async () => {
      mockPrisma.eventTypeConfig.findMany.mockResolvedValue([
        createEventType({ slug: 'speeding', name: 'Speeding' }),
      ]);

      const result = await service.getEventType('speeding');

      expect(result).not.toBeNull();
      expect(result?.name).toBe('Speeding');
    });

    it('returns null for non-existent slug', async () => {
      mockPrisma.eventTypeConfig.findMany.mockResolvedValue([createEventType({ slug: 'idle' })]);

      const result = await service.getEventType('non-existent');

      expect(result).toBeNull();
    });

    it('uses cache from previous load', async () => {
      mockPrisma.eventTypeConfig.findMany.mockResolvedValue([createEventType({ slug: 'test' })]);

      await service.getAllEventTypes();
      await service.getEventType('test');

      expect(mockPrisma.eventTypeConfig.findMany).toHaveBeenCalledTimes(1);
    });
  });

  describe('getAllMergedConfigsForVehicle()', () => {
    it("gives a vehicle every system type and its own organisation's custom types", async () => {
      mockPrisma.eventTypeConfig.findMany.mockResolvedValue([
        createEventType({ slug: 'speeding' }),
        { ...createEventType({ id: 'mine', slug: 'mine' }), organizationId: 'org-1' },
        { ...createEventType({ id: 'theirs', slug: 'theirs' }), organizationId: 'org-2' },
      ]);
      mockPrisma.vehicle.findMany.mockResolvedValue([{ id: 'vehicle-1', organizationId: 'org-1' }]);

      const result = await service.getAllMergedConfigsForVehicle('vehicle-1');

      expect(result.map((config) => config.slug)).toEqual(['speeding', 'mine']);
    });

    it('folds the fleet alert override over the trigger config', async () => {
      mockPrisma.eventTypeConfig.findMany.mockResolvedValue([
        createEventType({ slug: 'speeding' }),
      ]);
      mockPrisma.vehicle.findMany.mockResolvedValue([{ id: 'vehicle-1', organizationId: 'org-1' }]);

      const [config] = await service.getAllMergedConfigsForVehicle('vehicle-1', {
        speeding: { triggerConfig: { value: 120 }, isEnabled: false },
      });

      expect(config.isEnabled).toBe(false);
      expect(config.effectiveTriggerConfig).toMatchObject({ field: 'speed', value: 120 });
    });

    it('returns an empty array if no event types are configured', async () => {
      mockPrisma.eventTypeConfig.findMany.mockResolvedValue([]);
      mockPrisma.vehicle.findMany.mockResolvedValue([{ id: 'vehicle-1', organizationId: 'org-1' }]);

      expect(await service.getAllMergedConfigsForVehicle('vehicle-1')).toEqual([]);
    });
  });
});
