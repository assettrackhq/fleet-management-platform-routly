/**
 * Названия типов событий.
 *
 * Тип события приходит из API константой вроде `HARSH_BRAKING`. До сих пор
 * каждый экран превращал её в текст по-своему: таблица парка брала английскую
 * `EventTypeLabels` из `@routly/shared`, карта трека переводила подчёркивания
 * в пробелы и ставила заглавные, а предпросмотр отчёта показывал
 * «HARSH BRAKING». Три написания одного и того же, и все три по-английски.
 *
 * Слова согласованы с `analysisSettings.alertNames.*`: там правило называется
 * «Резкое торможение», и событие, которое оно поднимает, должно называться
 * так же.
 *
 * Свои типы событий оператор заводит в админке — они приходят с именем из API
 * и сюда не попадают; `useEventTypeLabel()` предпочитает имя из API.
 */
export const ruEvents = {
  events: {
    ecoComponents: {
      fuel: 'Топливо',
      idling: 'Простой',
      harsh: 'Резкие манёвры',
      speeding: 'Превышения',
      rpm: 'Обороты',
    },
    activities: {
      trip: 'Поездка',
      speeding: 'Превышение скорости',
      idle: 'Простой',
      parking: 'Стоянка',
      stop: 'Остановка',
      'geofence-visit': 'Визит в зону',
      offline: 'Нет связи',
    },
    types: {
      TRIP_START: 'Начало поездки',
      TRIP_END: 'Конец поездки',
      SPEEDING_START: 'Начало превышения',
      SPEEDING_END: 'Конец превышения',
      FUEL_FILL: 'Заправка',
      FUEL_DRAIN: 'Слив топлива',
      IDLE_START: 'Начало простоя',
      IDLE_END: 'Конец простоя',
      GEOFENCE_ENTER: 'Въезд в зону',
      GEOFENCE_EXIT: 'Выезд из зоны',
      GEOFENCE_DWELL_MIN: 'Недостаточно времени в зоне',
      GEOFENCE_DWELL_MAX: 'Превышено время в зоне',
      GEOFENCE_SPEEDING: 'Превышение в зоне',
      HARSH_ACCELERATION: 'Резкий разгон',
      HARSH_BRAKING: 'Резкое торможение',
      HARSH_CORNERING: 'Резкий поворот',
      DRIVER_CHANGED: 'Смена водителя',
      STOP: 'Остановка',
      PARKING: 'Стоянка',
      ENGINE_HOURS: 'Моточасы',
      LOW_FUEL: 'Низкий уровень топлива',
      // Больше не создаются, но хранятся в истории.
      TRIP: 'Поездка',
      IDLE: 'Простой',
      SPEEDING: 'Превышение скорости',
    },
    // Подписи к `TriggerType` из @routly/shared для админки типов событий.
    triggerTypes: {
      THRESHOLD: 'Порог',
      RANGE: 'Диапазон',
      DURATION: 'Длительность',
      GEOFENCE: 'Геозона',
      SENSOR_VALUE: 'Значение датчика',
      SENSOR_LEAP: 'Скачок датчика',
      DIGITAL_INPUT: 'Цифровой вход',
      EXPRESSION: 'Выражение',
    },
  },
} as const;

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuEvents = WidenLeaves<typeof ruEvents>;
