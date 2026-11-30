import type { JournalPreset } from './JournalFilters';

const WIDER: { value: JournalPreset; label: 'last90' | 'last365' }[] = [
  { value: '90', label: 'last90' },
  { value: '365', label: 'last365' },
];

/** The presets longer than the current one; a custom range has nothing to widen to. */
export function widerPresets(preset: JournalPreset) {
  if (preset === 'custom') return [];
  return WIDER.filter((option) => Number(option.value) > Number(preset));
}
