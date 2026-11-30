/** Воспроизведение трека на вкладке «Карта» любой записи. */
export const ruReplay = {
  replay: {
    sheetHandle: 'Изменить высоту панели: {{name}}',
    sheetpeek: 'Свёрнута',
    sheethalf: 'На половину экрана',
    sheetfull: 'Развёрнута',
    vehicleCount_one: '{{count}} объект',
    vehicleCount_few: '{{count}} объекта',
    vehicleCount_many: '{{count}} объектов',
    vehicleCount_other: '{{count}} объекта',
    eventCount_one: '{{count}} событие',
    eventCount_few: '{{count}} события',
    eventCount_many: '{{count}} событий',
    eventCount_other: '{{count}} события',
    backToVehicles: 'Назад к списку объектов',
    tripDetails: 'К сведениям о поездке',
    openReplay: 'Открыть воспроизведение',
    timeline: 'Позиция воспроизведения',
    noEvents: 'За этот период событий нет',
    eventsLoading: 'Загружаем события…',
    eventsFailed: 'Не удалось загрузить события',
    mapTab: 'Карта',
    loading: 'Загружаем трек…',
    loadFailed: 'Не удалось загрузить трек',
    ongoing: 'Ещё идёт',
    severity: 'Серьёзность',
    coordinates: 'Координаты',
    emptyTitle: 'Нет трека за этот период',
    emptyHint:
      'С {{from}} по {{to}} от объекта не пришло ни одной точки: он был не на связи или трекер был выключен.',
    singleTitle: 'За этот период только одна точка',
    singleHint:
      'Одна точка — ещё не маршрут: объект стоял или выходил на связь слишком редко, чтобы его нарисовать.',
    noTrackerTitle: 'Трекер не привязан',
    noTrackerHint: 'Привяжите трекер к объекту, и его трек начнёт записываться.',
    mapUnavailableTitle: 'Карта недоступна на этом устройстве',
    mapUnavailableHint:
      'Браузер не смог запустить карту (WebGL выключен или не поддерживается). Трек записан — откройте его на другом устройстве.',
  },
};

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuReplay = WidenLeaves<typeof ruReplay>;
