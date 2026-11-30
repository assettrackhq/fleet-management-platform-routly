/** Определение поездок (#115) и откуда берётся каждое значение настроек. */
export const ruTripDetection = {
  tripDetection: {
    groups: {
      detection: 'Определение движения',
      trips: 'Поездки',
      stops: 'Остановки и стоянки',
      quality: 'Качество данных',
      sensors: 'Датчики',
    },
    detection: {
      ignition: 'По зажиганию',
      speed: 'По скорости',
      gps: 'По расстоянию GPS',
    },
    detectionHint:
      'Хотя бы один способ. Зажигание само начинает поездку; скорость и GPS решают, движется ли объект.',
    fields: {
      speedThreshold: 'Мин. скорость движения',
      minTripDurationMs: 'Мин. длительность поездки',
      minTripDistanceKm: 'Мин. пробег поездки',
      minMovingMs: 'Мин. время в движении',
      idleTimeoutMs: 'Мин. время стоянки',
      ignitionOffGraceMs: 'Мин. время остановки',
      maxGapMs: 'Макс. перерыв в сообщениях',
      maxValidSpeedKmh: 'Макс. скорость для точки',
      ignitionSensor: 'Датчик зажигания',
      privateSensor: 'Датчик личного использования',
    },
    hints: {
      idleTimeoutMs: 'Остановка дольше этого завершает поездку.',
      ignitionOffGraceMs:
        'Остановка с выключенным зажиганием завершает поездку, если длится столько.',
      maxGapMs: 'Более долгое молчание делит поездку. 0 — не делить.',
      maxValidSpeedKmh:
        'Точка, до которой можно «доехать» только быстрее, отбрасывается. 0 — не отбрасывать.',
      privateSensor: 'Если датчик включён большую часть поездки, она личная.',
    },
    units: {
      kmh: 'км/ч',
      s: 'с',
      m: 'м',
      min: 'мин',
    },
    off: 'выкл.',
    channelIgnition: 'Канал зажигания',
    noPrivate: 'Нет',
    unpowered: 'У прицепа нет двигателя: поездки определяются только по движению.',
    noSensors: 'У объекта нет датчиков-переключателей для выбора.',
    eventSetup: {
      name: 'Поездка',
      description: 'Системный тип: поездки определяются настройками, а не правилом.',
      where: 'Настройки определения',
    },
  },
  profileInheritance: {
    source: {
      SYSTEM: 'система',
      ORGANIZATION: 'организация',
      GROUP: 'группа «{{name}}»',
      VEHICLE: 'объект',
    },
    own: {
      ORGANIZATION: 'эта организация',
      GROUP: 'эта группа',
      VEHICLE: 'этот объект',
    },
    effective: 'Действует: {{value}} · {{source}}',
    useInherited: {
      ORGANIZATION: 'Использовать системные значения',
      GROUP: 'Использовать настройки организации',
      VEHICLE: 'Использовать настройки парка',
    },
    resetToInherited: 'Сбросить к унаследованным',
    customised_one: 'Изменено здесь: {{count}}',
    customised_few: 'Изменено здесь: {{count}}',
    customised_many: 'Изменено здесь: {{count}}',
    customised_other: 'Изменено здесь: {{count}}',
    inheritsAll: 'Все значения унаследованы',
  },
} as const;

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuTripDetection = WidenLeaves<typeof ruTripDetection>;
