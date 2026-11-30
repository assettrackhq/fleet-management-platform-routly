import type { ReactNode } from 'react';
import type { StateCatalogEntry } from '@/lib/liveStates';
import type { MapOverlay } from '../FleetMapInner/useMapOverlay';
import type { FleetRow } from '../fleet-table';

export interface FleetMapViewProps {
  vehicles: FleetRow[];
  search: string;
  onSearchChange: (value: string) => void;
  state: string[];
  onStateChange: (value: string[]) => void;
  states: StateCatalogEntry[];
  group: string;
  onGroupChange: (value: string) => void;
  selectedId: string | null;
  onSelectVehicle: (id: string) => void;
  isLoading?: boolean;
  isTruncated?: boolean;
  totalCount?: number;
  panel?: ReactNode;
  overlay?: MapOverlay | null;
}
