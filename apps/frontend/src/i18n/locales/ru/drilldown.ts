/** Разворот виджета панели объекта в категорию (#85). */
export const ruDrilldown = {
  drilldown: {
    back: 'Назад к объекту',
    pickDay: 'Выбрать день',
    sections: {
      trips: 'Поездки',
      events: 'События',
      sensors: 'Датчики',
      fuel: 'Топливо',
      maintenance: 'Обслуживание',
    },
    events: {
      open: 'Открыть событие',
      noPosition: 'Нет координат',
    },
    fuel: {
      none: 'За этот день заправок и сливов нет',
    },
    maintenance: {
      open: 'Открыть запись',
    },
    trips: {
      open: 'Открыть поездку',
      hide: 'Скрыть поездку',
    },
  },
};

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuDrilldown = WidenLeaves<typeof ruDrilldown>;
