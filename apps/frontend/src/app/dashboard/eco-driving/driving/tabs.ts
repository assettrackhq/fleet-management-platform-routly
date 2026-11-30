export type DrivingTabValue = 'drivers' | 'vehicles' | 'violations' | 'efficiency';

export interface DrivingTabDef {
  value: DrivingTabValue;
  labelKey: 'common.drivers' | 'common.vehicles' | 'driving.violations' | 'driving.efficiency';
}

/**
 * Tab registry: a data array, so a follow-up appends a tab here plus its
 * content in `page.tsx` without restructuring the page. A ranking row opens
 * its record in the panel beside the table.
 */
export const DRIVING_TABS: DrivingTabDef[] = [
  // The section opens on its records: the violation log.
  { value: 'violations', labelKey: 'driving.violations' },
  { value: 'drivers', labelKey: 'common.drivers' },
  { value: 'vehicles', labelKey: 'common.vehicles' },
  { value: 'efficiency', labelKey: 'driving.efficiency' },
];
