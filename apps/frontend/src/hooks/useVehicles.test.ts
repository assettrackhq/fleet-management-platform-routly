// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createWrapper } from '@/test/utils';
import { useCreateVehicle, useVehicle, useVehicles, vehicleKeys } from './useVehicles';

// Mock the API
vi.mock('@/lib/api', () => ({
  getVehicles: vi.fn(),
  getVehicle: vi.fn(),
  getFleetSummary: vi.fn(),
  createVehicle: vi.fn(),
  updateVehicle: vi.fn(),
  deleteVehicle: vi.fn(),
}));

import { createVehicle, getVehicle, getVehicles } from '@/lib/api';

const mockGetVehicles = vi.mocked(getVehicles);
const mockGetVehicle = vi.mocked(getVehicle);
const mockCreateVehicle = vi.mocked(createVehicle);

const mockVehicle = {
  id: 'v1',
  customFields: {},
  name: 'Test Vehicle',
  plateNumber: 'ABC-123',
  deviceType: null,
  sensorCount: 0,
  isActive: true,
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
  lastPosition: null,
  todayStats: {
    distance: 0,
    maxSpeed: 0,
    avgSpeed: 0,
    points: 0,
    trips: 0,
    speedingCount: 0,
    harshCount: 0,
    idleMinutes: 0,
    fuelUsed: 0,
  },
};

const mockVehicleDetail = {
  ...mockVehicle,
  recentEvents: [],
  device: { type: null, protocol: null, phone: null },
  createdBy: null,
};

const mockVehiclesResponse = {
  data: [mockVehicle],
  pagination: { page: 1, limit: 25, total: 1, totalPages: 1 },
};

describe('vehicleKeys', () => {
  it('generates correct query keys', () => {
    expect(vehicleKeys.all).toEqual(['vehicles']);
    expect(vehicleKeys.lists()).toEqual(['vehicles', 'list']);
    expect(vehicleKeys.list({ page: 1 })).toEqual(['vehicles', 'list', { page: 1 }]);
    expect(vehicleKeys.detail('v1')).toEqual(['vehicles', 'detail', 'v1']);
    expect(vehicleKeys.summary({ from: '2024-01-01', to: '2024-01-01' })).toEqual([
      'vehicles',
      'summary',
      '2024-01-01',
      '2024-01-01',
      undefined,
    ]);
    // The group belongs in the key: the strip counts the filtered fleet now, so
    // two groups over the same dates are two different answers.
    expect(vehicleKeys.summary({ from: '2024-01-01', to: '2024-01-01', groupId: 'g1' })).toEqual([
      'vehicles',
      'summary',
      '2024-01-01',
      '2024-01-01',
      'g1',
    ]);
  });
});

describe('useVehicles', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('passes query params to API', async () => {
    mockGetVehicles.mockResolvedValue(mockVehiclesResponse);

    renderHook(() => useVehicles({ page: 2, limit: 50, search: 'truck' }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(mockGetVehicles).toHaveBeenCalledWith({ page: 2, limit: 50, search: 'truck' });
    });
  });
});

describe('useVehicle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetches single vehicle by id', async () => {
    mockGetVehicle.mockResolvedValue(mockVehicleDetail);

    const { result } = renderHook(() => useVehicle('v1'), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data?.name).toBe('Test Vehicle');
    expect(mockGetVehicle).toHaveBeenCalledWith('v1');
  });

  it('does not fetch when id is undefined', async () => {
    const { result } = renderHook(() => useVehicle(undefined), {
      wrapper: createWrapper(),
    });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockGetVehicle).not.toHaveBeenCalled();
  });
});

describe('useCreateVehicle', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a new vehicle', async () => {
    mockCreateVehicle.mockResolvedValue(mockVehicle);

    const { result } = renderHook(() => useCreateVehicle(), {
      wrapper: createWrapper(),
    });

    await act(async () => {
      await result.current.mutateAsync({ name: 'New Vehicle', plateNumber: 'XYZ-789' });
    });

    expect(mockCreateVehicle).toHaveBeenCalledWith({ name: 'New Vehicle', plateNumber: 'XYZ-789' });
  });
});
