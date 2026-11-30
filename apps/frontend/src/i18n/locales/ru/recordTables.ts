/** Таблицы записей разделов: топливо, журнал ТО, нарушения. */
export const ruRecordTables = {
  recordTables: {
    fuel: {
      viewEvents: 'События',
      viewSummary: 'Сводка',
      views: 'Вид раздела',
      level: 'Уровень, л',
      levelChange: '{{before}} → {{after}}',
      levelNoSeries: 'Нет показаний уровня топлива у этого события',
      location: 'Место',
      volume: 'Объём',
      drainType: 'Характер слива',
      drainSudden: 'Резкий',
      drainGradual: 'Постепенный',
      countOf: '{{shown}} из {{total}}',
    },
    violations: {
      scoreImpact: 'Влияние на оценку',
      pointsLost: 'Потеряно баллов',
    },
  },
};

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuRecordTables = WidenLeaves<typeof ruRecordTables>;
