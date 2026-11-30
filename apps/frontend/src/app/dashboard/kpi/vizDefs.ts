import type { ParseKeys } from 'i18next';
import type { CardWidth, GroupingType, VisualizationType } from './types';

export interface VizTypeDef {
  key: VisualizationType;
  labelKey: ParseKeys;
  icon: string;
  needsGrouping: boolean;
  supportsSecondary: boolean;
}

export interface GroupingDef {
  key: GroupingType;
  labelKey: ParseKeys;
}

export const VIZ_TYPES: VizTypeDef[] = [
  {
    key: 'singleNumber',
    labelKey: 'kpiBuilder.viz.singleNumber',
    icon: '#',
    needsGrouping: false,
    supportsSecondary: false,
  },
  {
    key: 'horizontalBar',
    labelKey: 'kpiBuilder.viz.horizontalBar',
    icon: '▬',
    needsGrouping: true,
    supportsSecondary: false,
  },
  {
    key: 'verticalBar',
    labelKey: 'kpiBuilder.viz.verticalBar',
    icon: '▮',
    needsGrouping: true,
    supportsSecondary: false,
  },
  {
    key: 'sparkline',
    labelKey: 'kpiBuilder.viz.sparkline',
    icon: '〜',
    needsGrouping: true,
    supportsSecondary: false,
  },
  {
    key: 'stackedBar',
    labelKey: 'kpiBuilder.viz.stackedBar',
    icon: '▦',
    needsGrouping: true,
    supportsSecondary: true,
  },
  {
    key: 'scatterPlot',
    labelKey: 'kpiBuilder.viz.scatterPlot',
    icon: '⁘',
    needsGrouping: true,
    supportsSecondary: true,
  },
  {
    key: 'dataTable',
    labelKey: 'kpiBuilder.viz.dataTable',
    icon: '☰',
    needsGrouping: true,
    supportsSecondary: false,
  },
];

export const GROUPINGS: GroupingDef[] = [
  { key: 'none', labelKey: 'kpiBuilder.groupings.none' },
  { key: 'byVehicle', labelKey: 'kpiBuilder.groupings.byVehicle' },
  { key: 'byGroup', labelKey: 'kpiBuilder.groupings.byGroup' },
  { key: 'byDriver', labelKey: 'kpiBuilder.groupings.byDriver' },
  { key: 'byDay', labelKey: 'kpiBuilder.groupings.byDay' },
];

export const CARD_WIDTHS: { value: CardWidth; labelKey: ParseKeys; cols: string }[] = [
  { value: 4, labelKey: 'kpiBuilder.widths.small', cols: '1/3' },
  { value: 6, labelKey: 'kpiBuilder.widths.medium', cols: '1/2' },
  { value: 12, labelKey: 'kpiBuilder.widths.full', cols: 'Full' },
];

export function getVizDef(key: VisualizationType): VizTypeDef {
  return VIZ_TYPES.find((v) => v.key === key) ?? VIZ_TYPES[0];
}

// --- Grid layout ---

export const GRID_COLS = 12;
export const GRID_ROW_HEIGHT = 55;
export const GRID_MARGIN: [number, number] = [8, 8];
export interface VizSizing {
  defaultWidth: number;
  defaultRowSpan: number;
  minColSpan: number;
  minRowSpan: number;
}

const VIZ_SIZING: Record<VisualizationType, VizSizing> = {
  // Two rows is a title and a figure; at three the figure floated in a
  // card twice its height, and a saved two-row card was stretched to three.
  singleNumber: { defaultWidth: 4, defaultRowSpan: 2, minColSpan: 2, minRowSpan: 2 },
  horizontalBar: { defaultWidth: 6, defaultRowSpan: 7, minColSpan: 3, minRowSpan: 4 },
  verticalBar: { defaultWidth: 6, defaultRowSpan: 7, minColSpan: 3, minRowSpan: 4 },
  sparkline: { defaultWidth: 6, defaultRowSpan: 6, minColSpan: 3, minRowSpan: 3 },
  stackedBar: { defaultWidth: 6, defaultRowSpan: 7, minColSpan: 3, minRowSpan: 4 },
  scatterPlot: { defaultWidth: 6, defaultRowSpan: 7, minColSpan: 3, minRowSpan: 4 },
  dataTable: { defaultWidth: 12, defaultRowSpan: 8, minColSpan: 4, minRowSpan: 4 },
};

export function getVizSizing(vizType: VisualizationType): VizSizing {
  return VIZ_SIZING[vizType];
}
