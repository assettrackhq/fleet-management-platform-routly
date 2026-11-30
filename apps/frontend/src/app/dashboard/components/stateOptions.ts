import type { StateCatalogEntry } from '@/lib/liveStates';

export interface StateOption {
  value: string;
  label: string;
  /** The state's colour token, for the dot beside its name. */
  color: string | null;
}

/**
 * The state filter's options: the organization's states as Event setup
 * configures them, highest priority first. Nothing selected means every
 * state, so there is no "all" option to tick.
 *
 * A selected slug the catalog does not list — an old link, or the snapshot
 * still on its way — stays as an option under its own name, so the filter
 * shows what is filtering rather than silently reading "all".
 */
export function stateOptions(
  states: StateCatalogEntry[],
  selected: readonly string[]
): StateOption[] {
  const options = states.map((state) => ({
    value: state.slug,
    label: state.name,
    color: state.color,
  }));
  for (const slug of selected) {
    if (!options.some((option) => option.value === slug)) {
      options.push({ value: slug, label: slug, color: null });
    }
  }
  return options;
}
