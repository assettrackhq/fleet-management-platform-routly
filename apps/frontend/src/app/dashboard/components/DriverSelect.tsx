import { User, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Spinner,
} from '@/components/ui';
import { useDriver, useDrivers } from '@/hooks';
import { cn } from '@/lib/utils';

interface DriverSelectProps {
  value: string | null;
  onChange: (driverId: string | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  allowClear?: boolean;
  /** Lands on the trigger, so a `<Label htmlFor>` can name it. */
  id?: string;
}

export function DriverSelect({
  value,
  onChange,
  placeholder,
  disabled = false,
  className,
  allowClear = true,
  id,
}: DriverSelectProps) {
  const { t } = useTranslation();
  // A default parameter cannot call the hook, so the fallback lives here.
  const placeholderText = placeholder ?? t('fleet.selectDriver');
  const [search, setSearch] = useState('');

  // Fetch active drivers
  const { data: driversData, isLoading } = useDrivers({
    limit: 100,
    isActive: true,
    search: search || undefined,
  });
  const { data: selectedDriverData } = useDriver(value ?? undefined);

  const drivers = useMemo(() => {
    const list = (driversData?.data ?? []).map((driver) => ({
      id: driver.id,
      name: driver.name,
      isActive: driver.isActive,
    }));

    if (value && selectedDriverData) {
      const exists = list.some((driver) => driver.id === value);
      if (!exists) {
        list.unshift({
          id: selectedDriverData.id,
          name: selectedDriverData.name,
          isActive: selectedDriverData.isActive,
        });
      }
    }

    return list;
  }, [driversData, selectedDriverData, value]);

  // Find selected driver name
  const selectedDriver = useMemo(() => {
    if (!value) return null;
    return drivers.find((d) => d.id === value);
  }, [value, drivers]);

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(null);
  };

  return (
    <div className={cn('relative', className)}>
      <Select
        value={value ?? undefined}
        onValueChange={(val) => onChange(val || null)}
        disabled={disabled}
      >
        <SelectTrigger
          id={id}
          className={cn(allowClear && value && 'pr-14', !value && 'text-muted-foreground')}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <User className="h-4 w-4 shrink-0 text-muted-foreground" />
            <SelectValue placeholder={placeholderText}>
              {selectedDriver?.name || placeholderText}
            </SelectValue>
          </span>
        </SelectTrigger>

        {/* Outside the trigger: a button inside a button is invalid HTML, and
            the browser gave the click to whichever it felt like — clearing the
            driver also opened the list. */}
        {allowClear && value && (
          <Button
            variant="ghost"
            size="icon"
            type="button"
            onClick={handleClear}
            aria-label={t('fleet.clearDriver')}
            className="absolute right-8 top-1/2 h-6 w-6 -translate-y-1/2"
          >
            <X className="w-3 h-3 text-muted-foreground" />
          </Button>
        )}

        <SelectContent className="max-h-72">
          {/* Sticky so the field stays put while the list scrolls under it. */}
          <div className="sticky top-0 z-10 -mx-1 -mt-1 mb-1 border-b border-border bg-popover p-2">
            <SearchInput
              value={search}
              onValueChange={setSearch}
              placeholder={t('fleet.searchDrivers')}
              // Radix Select treats keystrokes as typeahead for its items.
              onKeyDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            />
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-4">
              <Spinner />
            </div>
          ) : drivers.length === 0 ? (
            <div className="py-4 text-center text-sm text-muted-foreground">
              {search ? t('drivers.notFound') : t('drivers.noneAvailable')}
            </div>
          ) : (
            drivers.map((driver) => (
              <SelectItem key={driver.id} value={driver.id}>
                {driver.name}
                {driver.isActive === false && ` (${t('drivers.statusInactive').toLowerCase()})`}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
