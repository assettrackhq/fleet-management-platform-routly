/** Единицы, относительное время и прочие форматированные значения. */
export const ruFormat = {
  format: {
    // Сокращения не склоняются, поэтому отдельные формы для 1/2/5 не нужны.
    timeAgo: {
      justNow: 'только что',
      minutes: '{{count}} мин назад',
      hours: '{{count}} ч назад',
      days: '{{count}} дн. назад',
    },
    duration: {
      hoursMinutes: '{{hours}} ч {{minutes}} мин',
      hours: '{{hours}} ч',
      minutes: '{{minutes}} мин',
    },
    units: {
      kmh: 'км/ч',
      km: 'км',
      km2: 'км²',
      m: 'м',
      m2: 'м²',
      l: 'л',
      lPer100km: 'л/100 км',
      h: 'ч',
      min: 'мин',
      s: 'с',
      ms: 'мс',
    },
    latency: {
      ms: '{{value}} мс ({{quality}})',
      seconds: '{{value}} с ({{quality}})',
      excellent: 'отлично',
      good: 'хорошо',
      slow: 'медленно',
      verySlow: 'очень медленно',
    },
  },
};

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuFormat = WidenLeaves<typeof ruFormat>;
