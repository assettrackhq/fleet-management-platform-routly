import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { DeviceSaved } from '@/lib/api/devices';
import type { UnitRecord } from '../../types';
import { DeviceSection } from './DeviceSection';

const { save } = vi.hoisted(() => ({ save: vi.fn() }));
const deviceType = {
  id: 'imei-type',
  vendor: 'Teltonika',
  model: 'FMC130',
  protocol: 'teltonika',
  propertySchema: [],
  parameterHints: [],
  sensorTemplate: [],
  createdAt: '2026-10-20T00:00:00Z',
  updatedAt: '2026-10-20T00:00:00Z',
};
const device = {
  id: 'device-1',
  organizationId: 'org-1',
  deviceTypeId: deviceType.id,
  deviceType,
  ident: '490154203237518',
  phone: null,
  provider: null,
  providerDeviceId: null,
  installedAt: null,
  vehicleId: 'unit-1',
  properties: {},
  secrets: [],
  createdAt: '2026-10-20T00:00:00Z',
  updatedAt: '2026-10-20T00:00:00Z',
};
vi.mock('@/hooks', () => ({
  useVehicleDevice: () => ({ data: device, isLoading: false }),
  useDeviceTypes: () => ({ data: [deviceType] }),
  useSaveDevice: () => ({ mutateAsync: save, isPending: false }),
}));

it('renders returned diagnostics after a successful form save', async () => {
  const warnings: DeviceSaved['warnings'] = [
    { code: 'IDENT_FORMAT' },
    { code: 'IDENT_SILENT' },
    { code: 'IDENT_CHANGED' },
    { code: 'IDENT_REPORTING', lastSeenAt: '2026-10-20T12:00:00Z' },
  ];
  save.mockResolvedValue({ ...device, ident: 'typo', warnings });
  render(<DeviceSection vehicle={{ id: 'unit-1' } as UnitRecord} />);
  const identInput = screen.getByLabelText('IMEI / identifier');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  fireEvent.change(identInput, { target: { value: 'typo' } });
  const hint = screen.getByText(/15-digit IMEI/);
  expect(identInput.nextElementSibling).toBe(hint);
  expect(identInput).toHaveAttribute('aria-describedby', hint.id);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  fireEvent.change(identInput, { target: { value: device.ident } });
  expect(screen.queryByText(/15-digit IMEI/)).not.toBeInTheDocument();
  expect(identInput).not.toHaveAttribute('aria-describedby');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('IMEI / identifier'), { target: { value: 'typo' } });
  fireEvent.click(await screen.findByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('matches exactly'));
  const callout = screen.getByRole('status');
  expect(save).toHaveBeenCalledWith({ id: 'device-1', body: { ident: 'typo' } });
  expect(callout).not.toHaveTextContent('15-digit IMEI');
  expect(callout).toHaveTextContent('matches exactly');
  expect(callout).toHaveTextContent('new ident');
  expect(callout).toHaveTextContent('2026-10-20T12:00:00Z');
  expect(screen.getByLabelText('IMEI / identifier')).toHaveValue('typo');
  expect(screen.getAllByText(/15-digit IMEI/)).toHaveLength(1);
  fireEvent.change(screen.getByLabelText('IMEI / identifier'), { target: { value: device.ident } });
  expect(screen.queryByText(/15-digit IMEI/)).not.toBeInTheDocument();
});
