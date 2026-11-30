import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, MENU_CONTENT, MENU_ITEM } from '@/components/ui';
import { KPI_PRESETS } from '../presets';
import type { CardConfig } from '../types';
import { DEFAULT_ROLLING_DAYS, generateId, getDefaultDateRange } from '../utils';

/**
 * Adds a ready-made card. What it inserts is an ordinary card — editable,
 * duplicable, deletable — so the preset is a starting point rather than a
 * second kind of thing on the board.
 */
export function PresetMenu({ onAdd }: { onAdd: (card: CardConfig) => void }) {
  const { t } = useTranslation();
  const now = new Date().toISOString();

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="ghost">
          <Sparkles className="mr-1 h-4 w-4" />
          {t('kpiBuilder.addPreset')}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className={`${MENU_CONTENT} w-56`}>
          {KPI_PRESETS.map((preset) => (
            <DropdownMenu.Item
              key={preset.id}
              onSelect={() =>
                onAdd({
                  ...preset.card,
                  title: t(preset.labelKey),
                  id: generateId(),
                  dateRange: getDefaultDateRange(),
                  rollingDays: DEFAULT_ROLLING_DAYS,
                  createdAt: now,
                  updatedAt: now,
                })
              }
              className={MENU_ITEM}
            >
              {t(preset.labelKey)}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
