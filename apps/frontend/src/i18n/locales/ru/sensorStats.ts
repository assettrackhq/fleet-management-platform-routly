/** Статистика датчиков за период записи: колонки таблиц и поля карточки (#265). */
export const ruSensorStats = {
  sensorStats: {
    group: 'Датчики',
    section: 'Датчики',
    column: '{{sensor}}: {{statistic}}',
    statistics: {
      initial: 'в начале',
      final: 'в конце',
      min: 'мин.',
      max: 'макс.',
      avg: 'среднее',
      delta: 'за период',
      timeOn: 'время включения',
    },
  },
};

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuSensorStats = WidenLeaves<typeof ruSensorStats>;
