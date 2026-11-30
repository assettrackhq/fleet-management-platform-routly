import { useMemo } from 'react';
import { TypeFilterSheet } from '@/components/timeline';

/**
 * Choosing which counts the Reports screen carries.
 *
 * Separate from `EventWidgets`, which draws the card, because the two cannot
 * live in the same place. The card belongs in the page, scrolling with
 * everything else; the sheet is positioned with `absoluteFill` and so fills
 * whatever it is nested in — put inside the scroll view it filled the scroll
 * *content*, which is several screens tall, and its closed resting position
 * landed in the middle of the catalogue with the whole picker drawn over it.
 *
 * So the sheet is rendered beside the scroll view, the way the timeline has
 * always rendered the same component, and the card asks for it by calling back
 * up. The selection is owned by the screen (`useWidgetTypes`) and passed to
 * both, so nothing global has to carry it between the two.
 */

interface WidgetTypeSheetProps {
  isOpen: boolean;
  onClose: () => void;
  widgetTypes: string[];
  onChange: (types: string[]) => void;
}

export function WidgetTypeSheet({ isOpen, onClose, widgetTypes, onChange }: WidgetTypeSheetProps) {
  const selected = useMemo(() => new Set(widgetTypes), [widgetTypes]);

  const toggle = (value: string) =>
    onChange(
      selected.has(value) ? widgetTypes.filter((type) => type !== value) : [...widgetTypes, value]
    );

  const toggleFamily = (types: readonly string[]) => {
    const isWhole = types.every((type) => selected.has(type));
    onChange(
      isWhole
        ? widgetTypes.filter((type) => !types.includes(type))
        : [...widgetTypes, ...types.filter((type) => !selected.has(type))]
    );
  };

  return (
    <TypeFilterSheet
      isOpen={isOpen}
      selected={selected}
      onToggle={toggle}
      onToggleFamily={toggleFamily}
      onClear={() => onChange([])}
      onClose={onClose}
    />
  );
}
