/** Журнал событий парка: интервалы, события и оповещения в одной таблице. */
export const ruJournal = {
  journal: {
    title: 'События',
    loaded: 'Загружено: {{count}}',
    empty: 'Ничего не нашлось',
    emptyHint: 'Под эти фильтры не подходит ни одна запись.',
    loadFailed: 'Не удалось загрузить журнал',
    columns: {
      begin: 'Начало',
      end: 'Конец',
      duration: 'Длительность',
      type: 'Тип',
      vehicle: 'Объект',
      driver: 'Водитель',
      place: 'Место',
      severity: 'Важность',
      value: 'Значение',
      state: 'Состояние',
      notes: 'Заметки',
      source: 'Источник',
    },
    source: {
      activity: 'Интервал',
      event: 'Событие',
      alert: 'Оповещение',
    },
    state: {
      active: 'Идёт',
      closed: 'Завершено',
      alert: {
        NEW: 'Оповещено · новое',
        ACKNOWLEDGED: 'Оповещено · в работе',
        RESOLVED: 'Оповещено · решено',
      },
    },
    filters: {
      type: 'Тип',
      allTypes: 'Все типы',
      eventSetup: 'Настройка событий',
      systemTypes: 'Системные',
      source: 'Источник',
      allSources: 'Все источники',
      severity: 'Важность',
      anySeverity: 'Любая важность',
      activeNow: 'Сейчас',
      period: 'Период',
      clear: 'Сбросить',
    },
    panel: {
      status: 'Статус',
      raisedBy: 'Событие',
    },
    value: {
      speed: '{{speed}} км/ч при {{limit}}',
      litres: '{{volume}} л',
    },
  },
};

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuJournal = WidenLeaves<typeof ruJournal>;
