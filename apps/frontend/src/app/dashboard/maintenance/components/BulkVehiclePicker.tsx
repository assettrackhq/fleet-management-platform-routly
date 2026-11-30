import { useTranslation } from 'react-i18next';
import {
  Checkbox,
  Label,
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui';
import type { GroupTreeNode, VehicleResponse } from '@/lib/api';

interface BulkVehiclePickerProps {
  rows: VehicleResponse[];
  search: string;
  onSearch: (search: string) => void;
  groupId: string;
  onGroup: (groupId: string) => void;
  groups: GroupTreeNode[];
  picked: Set<string>;
  onToggle: (id: string) => void;
  inGroup: boolean;
  count: number;
}

/**
 * Who gets the plan: a group, a search, or hand-picked machines. A chosen
 * group covers its vehicles — the boxes then only show who is in it.
 */
export function BulkVehiclePicker({
  rows,
  search,
  onSearch,
  groupId,
  onGroup,
  groups,
  picked,
  onToggle,
  inGroup,
  count,
}: BulkVehiclePickerProps) {
  const { t } = useTranslation();

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="bulk-group">{t('maintenance.bulkGroup')}</Label>
        <Select value={groupId} onValueChange={onGroup}>
          <SelectTrigger id="bulk-group" className="min-h-[44px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{t('maintenance.allGroups')}</SelectItem>
            {groups.map((group) => (
              <SelectItem key={group.id} value={group.id}>
                {group.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="font-medium text-sm">{t('maintenance.bulkVehicles')}</span>
        <SearchInput
          value={search}
          onValueChange={onSearch}
          placeholder={t('maintenance.bulkSearchPlaceholder')}
        />
        <p className="text-muted-foreground text-xs">{t('maintenance.bulkSelected', { count })}</p>
        <ul className="flex max-h-44 flex-col gap-1 overflow-y-auto">
          {rows.map((vehicle) => (
            <li key={vehicle.id}>
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-muted">
                <Checkbox
                  checked={inGroup || picked.has(vehicle.id)}
                  disabled={inGroup}
                  onChange={() => onToggle(vehicle.id)}
                />
                <span className="truncate">{vehicle.name || vehicle.plateNumber}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
