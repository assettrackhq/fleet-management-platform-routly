import { useMemo, useState } from 'react';
import { useGroupsTree, useVehicles } from '@/hooks';

/**
 * The "which vehicles" half of a bulk dialog: a group, a search, or hand
 * picks, ready to spread onto `BulkVehiclePicker`. A group wins over picks —
 * the backend expands it, and both at once would double-schedule the overlap.
 */
export function useBulkVehicleSelection(isOpen: boolean) {
  const { data: vehicles } = useVehicles({ limit: 200, isActive: true }, { enabled: isOpen });
  const { data: tree } = useGroupsTree();

  const [groupId, setGroupId] = useState('none');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<Set<string>>(new Set());

  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (vehicles?.data ?? []).filter((vehicle) => {
      if (groupId !== 'none' && vehicle.groupId !== groupId) return false;
      if (!needle) return true;
      return `${vehicle.name} ${vehicle.plateNumber}`.toLowerCase().includes(needle);
    });
  }, [vehicles, groupId, search]);

  const groups = Array.isArray(tree) ? [] : (tree?.tree ?? []);

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const inGroup = groupId !== 'none';
  const vehicleIds = inGroup ? rows.map((v) => v.id) : [...picked];

  return {
    groupId,
    inGroup,
    vehicleIds,
    pickerProps: {
      rows,
      search,
      onSearch: setSearch,
      groupId,
      onGroup: setGroupId,
      groups,
      picked,
      onToggle: toggle,
      inGroup,
      count: vehicleIds.length,
    },
  };
}
