/** Значения датчиков в момент события: вкладка «Вывод» типа события, журнал, карточка (#267). */
export const ruSensorCapture = {
  sensorCapture: {
    outputTitle: 'Значения датчиков в момент события',
    outputHint:
      'Событие сохраняет значение первого датчика каждого выбранного типа у объекта — из последнего сообщения до события, не старше 15 минут. Нет такого сообщения — значение остаётся пустым.',
    empty:
      'Ни у одного объекта ещё нет датчиков. Добавьте датчики объектам, чтобы сохранять их значения.',
    loadFailed: 'Не удалось загрузить датчики объектов.',
    limit: 'Можно выбрать до {{max}} датчиков.',
    units_one: '{{count}} объект',
    units_few: '{{count}} объекта',
    units_many: '{{count}} объектов',
    units_other: '{{count}} объекта',
    noUnits: 'нет у объектов',
    group: 'Датчики в момент события',
    section: 'Датчики в момент события',
    column: '{{sensor}} (в момент события)',
    on: 'Вкл.',
    off: 'Выкл.',
  },
};

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuSensorCapture = WidenLeaves<typeof ruSensorCapture>;
