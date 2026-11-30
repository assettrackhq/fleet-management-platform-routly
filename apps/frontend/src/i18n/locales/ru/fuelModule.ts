/** Модуль топлива (#114): датчики уровня, заправки, сливы, фильтрация, расход. */
export const ruFuelModule = {
  fuelModule: {
    title: 'Модуль топлива',
    settingsDescription:
      'Значения для всего парка. В свойствах объекта любое из них можно изменить для одного объекта.',
    groups: {
      general: 'Расчёт',
      fill: 'Заправки',
      drain: 'Сливы',
      filtration: 'Фильтрация',
      consumption: 'Расход',
    },
    fields: {
      enabled: 'Рассчитывать топливо',
      levelSensors: 'Датчики уровня',
      minFillLiters: 'Минимальная заправка',
      fillSettleMs: 'Время на успокоение уровня',
      ignoreFillWhileMoving: 'Не искать заправки в движении',
      fillMergeMs: 'Объединять заправки в пределах',
      minDrainLiters: 'Минимальный слив',
      maxDrainRateLps: 'Максимальная скорость слива',
      detectDrainWhileMoving: 'Искать сливы в движении',
      drainIgnition: 'Искать сливы при зажигании',
      drainTimeThresholdMs: 'Внезапным считать падение быстрее',
      drainMergeMs: 'Объединять сливы в пределах',
      smoothingWindow: 'Сглаживание (показаний)',
      noiseFilterLiters: 'Игнорировать изменения меньше',
      maxJumpLiters: 'Игнорировать скачки больше',
      movingSpeedKmh: 'Движением считать скорость выше',
      consumptionMethod: 'Способ расчёта расхода',
      normLPer100Km: 'Норма в движении',
      normIdleLPerHour: 'Норма на холостом ходу',
      seasonalMultiplier: 'Сезонный коэффициент',
      seasonalMonths: 'Месяцы коэффициента',
    },
    options: {
      drainIgnition: { any: 'Всегда', off: 'Только выключенном', on: 'Только включённом' },
      consumptionMethod: { sensor: 'По датчику уровня', rate: 'По норме' },
    },
    units: {
      l: 'л',
      s: 'с',
      min: 'мин',
      lps: 'л/с',
      kmh: 'км/ч',
      readings: 'шт.',
      lPer100: 'л/100 км',
      lPerHour: 'л/ч',
      x: '×',
    },
    hints: {
      levelSensors:
        'Несколько баков суммируются в один уровень. Не выбрано — первый датчик уровня.',
      noLevelSensors: 'У объекта нет датчика уровня топлива или значения в литрах.',
      consumptionRate: 'Расход = расстояние × норма + время холостого хода × норма.',
    },
    default: 'По умолчанию: {{value}}',
    firstLevelSensor: 'первый датчик уровня',
    yes: 'да',
    no: 'нет',
  },
} as const;

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuFuelModule = WidenLeaves<typeof ruFuelModule>;
