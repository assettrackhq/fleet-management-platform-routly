import { ChevronDown, X } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  LoadingState,
  Popover,
  PopoverContent,
  PopoverTrigger,
  SearchInput,
} from '@/components/ui';
import { cn } from '@/lib/utils';
import { OptionItem, SelectAllItem } from './SelectItems';
import type { MultiSelectComboboxProps } from './types';

export function MultiSelectCombobox({
  options,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  allSelectedLabel,
  icon,
  disabled = false,
  isLoading = false,
  className,
  maxDisplayItems = 2,
  showSelectAll = true,
  onSearch,
  searchValue: controlledSearch,
  ariaLabel,
}: MultiSelectComboboxProps) {
  const { t } = useTranslation();
  // Defaults belong in the catalogue, not in the parameter list: a default is
  // a string living in a component, and this app's first language is Russian,
  // so `'No items found'` was English text that nothing could translate.
  const placeholderText = placeholder ?? t('common.selectItems');
  const searchText = searchPlaceholder ?? t('common.search');
  const emptyText = emptyMessage ?? t('common.empty');
  const allLabel = allSelectedLabel ?? t('common.all');
  const [open, setOpen] = useState(false);
  const [internalSearch, setInternalSearch] = useState('');

  const searchQuery = controlledSearch ?? internalSearch;
  const setSearchQuery = onSearch ?? setInternalSearch;

  const filteredOptions = useMemo(() => {
    if (!searchQuery) return options;
    const query = searchQuery.toLowerCase();
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(query) || opt.description?.toLowerCase().includes(query)
    );
  }, [options, searchQuery]);

  const selectedLabels = useMemo(() => {
    return value.map((v) => options.find((o) => o.value === v)?.label).filter(Boolean) as string[];
  }, [value, options]);

  const displayText = useMemo(() => {
    if (value.length === 0) return placeholderText;
    if (value.length === options.length && options.length > 0) return allLabel;
    if (selectedLabels.length <= maxDisplayItems) return selectedLabels.join(', ');
    return `${selectedLabels.slice(0, maxDisplayItems).join(', ')} +${selectedLabels.length - maxDisplayItems}`;
  }, [value, selectedLabels, placeholderText, allLabel, maxDisplayItems, options.length]);

  const handleToggle = useCallback(
    (optionValue: string) => {
      const newValue = value.includes(optionValue)
        ? value.filter((v) => v !== optionValue)
        : [...value, optionValue];
      onChange(newValue);
    },
    [value, onChange]
  );

  const handleSelectAll = useCallback(() => {
    onChange(value.length === options.length ? [] : options.map((o) => o.value));
  }, [value, options, onChange]);

  const handleClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onChange([]);
    },
    [onChange]
  );

  const isAllSelected = value.length === options.length && options.length > 0;
  const isIndeterminate = value.length > 0 && value.length < options.length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* The clear button sits beside the trigger, laid over its right edge,
          not inside it: a button in a button is invalid HTML, and React says
          so in the console on every screen with a selection. */}
      <div className={cn('relative', className)}>
        <PopoverTrigger asChild disabled={disabled}>
          <button
            type="button"
            aria-label={ariaLabel ? `${ariaLabel}: ${displayText}` : undefined}
            className={cn(
              'flex h-control w-full items-center justify-between gap-2 px-3 text-base',
              'rounded-lg border border-border bg-card',
              'transition-[border-color,box-shadow] duration-150 hover:border-input',
              'outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              value.length === 0 && 'text-muted-foreground',
              value.length > 0 && 'pr-16'
            )}
          >
            <div className="flex items-center gap-2 min-w-0 flex-1">
              {icon && <span className="shrink-0">{icon}</span>}
              <span className="truncate">{displayText}</span>
            </div>
          </button>
        </PopoverTrigger>
        <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center gap-1">
          {value.length > 0 && !disabled && (
            <Button
              variant="ghost"
              size="icon"
              type="button"
              onClick={handleClear}
              aria-label={t('common.clearSelection')}
              className="pointer-events-auto"
            >
              <X className="w-3 h-3 text-muted-foreground" />
            </Button>
          )}
          <ChevronDown
            className={cn(
              'w-4 h-4 text-muted-foreground transition-transform',
              open && 'rotate-180'
            )}
          />
        </div>
      </div>

      <PopoverContent className="w-[280px] overflow-hidden">
        <div className="p-2 border-b border-border">
          <SearchInput
            value={searchQuery}
            onValueChange={setSearchQuery}
            placeholder={searchText}
          />
        </div>

        <div className="max-h-[280px] overflow-y-auto">
          {isLoading ? (
            <LoadingState label={t('common.loading')} className="min-h-0 py-8" />
          ) : filteredOptions.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">{emptyText}</div>
          ) : (
            <div className="p-1">
              {showSelectAll && !searchQuery && (
                <SelectAllItem
                  checked={isAllSelected}
                  indeterminate={isIndeterminate}
                  onToggle={handleSelectAll}
                  label={allLabel}
                />
              )}
              {filteredOptions.map((option) => (
                <OptionItem
                  key={option.value}
                  option={option}
                  checked={value.includes(option.value)}
                  onToggle={() => handleToggle(option.value)}
                />
              ))}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
