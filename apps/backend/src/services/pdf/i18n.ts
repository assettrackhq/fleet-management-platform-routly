import type { Report } from '../reports/index.js';

/**
 * The words a PDF prints that are not data, in the reader's language.
 *
 * Small and local on purpose: the backend has no catalogue, and a PDF needs a
 * few dozen fixed labels, not a translation system. The language is the
 * requester's preference (`ReportConfig.language`); anything other than
 * Russian reads English, which every report spoke before.
 *
 * Column labels are translated in every report PDF; a key missing here keeps
 * its English label. The CSV and XLSX keep their English headers — those
 * files are read by spreadsheets and scripts, which key on them.
 */

export interface PdfStrings {
  title: Record<Report['type'], string>;
  organisation: string;
  period: string;
  timeZone: string;
  metric: string;
  metricName: { distance: string; duration: string };
  generated: string;
  /** The totals row's label. */
  total: string;
  /** A table with no rows says so instead of printing a bare header. */
  emptyTable: string;
  page: (current: number, count: number) => string;
  kpi: {
    avgScore: string;
    avgScoreViolators: string;
    violations: string;
    violationsPer100km: string;
    costPer100km: string;
  };
  level: Record<'excellent' | 'good' | 'average' | 'poor', string>;
  /**
   * Column labels by key, or by `TYPE.key` where one report means something
   * else by a shared key; absent keys keep the English label.
   */
  columns: Record<string, string>;
}

const EN: PdfStrings = {
  title: {
    OBJECTS: 'Objects Report',
    EVENTS: 'Events Report',
    DRIVING_SCORE: 'Driving Score Report',
    VIOLATIONS: 'Violations Report',
    MAINTENANCE: 'Maintenance Report',
  },
  organisation: 'Organisation',
  period: 'Period',
  timeZone: 'Time zone',
  metric: 'Metric',
  metricName: { distance: 'distance (km)', duration: 'time (s)' },
  generated: 'Generated',
  total: 'Total',
  emptyTable: 'No rows in this period',
  page: (current, count) => `Page ${current} of ${count}`,
  kpi: {
    avgScore: 'Average score',
    avgScoreViolators: 'Average score, violators',
    violations: 'Violations',
    violationsPer100km: 'Violations per 100 km',
    costPer100km: 'Cost per 100 km',
  },
  level: { excellent: 'Excellent', good: 'Good', average: 'Average', poor: 'Poor' },
  columns: {},
};

const RU: PdfStrings = {
  title: {
    OBJECTS: 'Отчёт по объектам',
    EVENTS: 'Отчёт по событиям',
    DRIVING_SCORE: 'Эко-вождение',
    VIOLATIONS: 'Нарушения',
    MAINTENANCE: 'Техобслуживание',
  },
  organisation: 'Организация',
  period: 'Период',
  timeZone: 'Часовой пояс',
  metric: 'Метрика',
  metricName: { distance: 'пробег (км)', duration: 'время (с)' },
  generated: 'Сформирован',
  total: 'Итого',
  emptyTable: 'Нет строк за этот период',
  page: (current, count) => `Стр. ${current} из ${count}`,
  kpi: {
    avgScore: 'Средняя оценка',
    avgScoreViolators: 'Средняя оценка нарушителей',
    violations: 'Нарушения',
    violationsPer100km: 'Нарушений на 100 км',
    costPer100km: 'Стоимость на 100 км',
  },
  level: { excellent: 'Отлично', good: 'Хорошо', average: 'Средне', poor: 'Плохо' },
  columns: {
    groupLabel: 'Объект',
    vehicleName: 'Машина',
    plateNumber: 'Госномер',
    driverName: 'Водитель',
    date: 'Дата',
    trips: 'Поездки',
    distanceKm: 'Пробег, км',
    durationSec: 'Время, с',
    violations: 'Нарушения',
    score: 'Оценка',
    level: 'Уровень',
    cost: 'Стоимость',
    rate: 'Нарушений на 100 км',
    timestamp: 'Время',
    criterionName: 'Нарушение',
    value: 'Величина',
    severity: 'Серьёзность',
    tier: 'Ступень',
    lat: 'Широта',
    lon: 'Долгота',
    plans: 'Планы',
    overdue: 'Просрочено',
    dueSoon: 'Скоро',
    records: 'Обслуживаний',
    costTotal: 'Стоимость',
    costParts: 'Запчасти',
    costLabour: 'Работы',
    costPer1000km: 'Стоимость на 1000 км',
    currency: 'Валюта',
    // A maintenance row's person logged the work rather than drove.
    'MAINTENANCE.driverName': 'Исполнитель',
    // Objects and events.
    eventCount: 'События',
    tripCount: 'Поездки',
    totalDistance: 'Пробег, км',
    maxSpeed: 'Макс. скорость, км/ч',
    ecoScore: 'Эко-оценка',
    drivingScore: 'Оценка вождения',
    speedingCount: 'Превышения',
    harshAccelerationCount: 'Резкие разгоны',
    harshBrakingCount: 'Резкие торможения',
    harshCorneringCount: 'Резкие повороты',
    idleCount: 'Простои',
    totalIdleDuration: 'Простой, мин',
    fuelFillCount: 'Заправки',
    fuelDrainCount: 'Сливы',
    eventType: 'Тип события',
    duration: 'Длительность, с',
  },
};
export function pdfStrings(language: string | undefined): PdfStrings {
  return language?.toLowerCase().startsWith('ru') ? RU : EN;
}

/** A column's header in the reader's language, the report type's own reading first. */
export function columnLabel(
  strings: PdfStrings,
  type: Report['type'],
  col: { key: string; label: string }
): string {
  return strings.columns[`${type}.${col.key}`] ?? strings.columns[col.key] ?? col.label;
}
