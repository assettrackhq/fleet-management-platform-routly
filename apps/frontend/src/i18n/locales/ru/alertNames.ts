/**
 * Названия типов оповещений в настройках анализа.
 *
 * Оповещение — это тип события, и приходит оно со слагом из сида
 * (`SYSTEM_EVENT_TYPE_SLUGS` в `@routly/shared`): `harsh_braking`, а не
 * `harsh-braking`. Здесь перевод для тех, что поставляются с продуктом, плюс
 * три демо-типа; незнакомые показываются с именем из API.
 *
 * `idling` и `idle` — разные типы: первое — состояние «стоит с работающим
 * двигателем», второе — событие, которое меряет, сколько это длилось.
 */
export const ruAlertNames = {
  moving: 'В движении',
  idling: 'Простой',
  parked: 'Стоит',
  offline: 'Нет связи',
  'in-geofence': 'В зоне',
  trip: 'Поездка',
  parking: 'Стоянка',
  stop: 'Остановка',
  speeding: 'Превышение скорости',
  harsh_acceleration: 'Резкий разгон',
  harsh_braking: 'Резкое торможение',
  harsh_cornering: 'Резкий поворот',
  fuel_fill: 'Заправка',
  fuel_drain: 'Слив топлива',
  low_fuel: 'Мало топлива',
  engine_hours: 'Моточасы',
  idle: 'Длительный простой',
  geofence_enter: 'Въезд в зону',
  geofence_exit: 'Выезд из зоны',
  diagnostic_code: 'Код неисправности',
  trip_start: 'Начало поездки',
  trip_end: 'Конец поездки',
  engine_overheat: 'Перегрев двигателя',
};
