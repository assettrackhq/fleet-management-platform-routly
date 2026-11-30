import type { ReactNode } from 'react';

export interface MultiSelectOption {
  value: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface MultiSelectComboboxProps {
  options: MultiSelectOption[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  allSelectedLabel?: string;
  icon?: ReactNode;
  disabled?: boolean;
  isLoading?: boolean;
  className?: string;
  maxDisplayItems?: number;
  showSelectAll?: boolean;
  onSearch?: (query: string) => void;
  searchValue?: string;
  /** Names the trigger for a screen reader when no visible label sits beside it;
    what is selected is read after it. */
  ariaLabel?: string;
}
