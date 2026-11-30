const kpi = {
  vehicles: 'Машин',
  activeNow: 'В движении',
  distance: 'Пробег',
  idleTime: 'Простой',
  // Было «Violations» — нарушения чего, клиенту неочевидно.
  incidents: 'Превышения и резкие манёвры',
  trips_one: '{{count}} поездка',
  trips_few: '{{count}} поездки',
  trips_many: '{{count}} поездок',
  trips_other: '{{count}} поездки',
  speeding: 'превышений: {{count}}',
};

// Экран, блоки которого можно двигать — пока это обзор топлива.
const board = {
  customize: 'Настроить',
  editingHint: 'Перетащите блок или потяните за край',
  save: 'Сохранить',
  reset: 'Как было',
  addBack_one: 'Вернуть блок',
  addBack_few: 'Вернуть блоки ({{count}})',
  addBack_many: 'Вернуть блоки ({{count}})',
  addBack_other: 'Вернуть блоки ({{count}})',
  hide: 'Скрыть «{{name}}»',
  saveFailed: 'Не удалось сохранить расположение',
};

const dashboard = {
  refresh: 'Обновить данные',
  createReport: 'Создать отчёт',
  live: 'Прямой эфир',
  reconnecting: 'Переподключение…',
};

export const ruKpi = {
  kpi,
  board,
  dashboard,
};

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuKpi = WidenLeaves<typeof ruKpi>;
