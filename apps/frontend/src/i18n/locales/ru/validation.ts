/**
 * Сообщения проверки форм.
 *
 * Zod-схемы объявлены на уровне модуля, где `t` ещё нет, поэтому в схеме лежит
 * ключ (`'validation.required'`), а переводит его место, которое показывает
 * ошибку. Лимиты зашиты в ключ, а не подставляются: схем немного, и у каждого
 * поля свой предел.
 */
export const ruValidation = {
  validation: {
    required: 'Обязательное поле',
    number: 'Введите число',
    wholeNumber: 'Введите целое число',
    notNegative: 'Не может быть меньше 0',
    maxLength20: 'Не более 20 символов',
    maxLength50: 'Не более 50 символов',
    maxLength100: 'Не более 100 символов',
    maxLength500: 'Не более 500 символов',
    invalidEmail: 'Некорректный адрес почты',
    invalidUrl: 'Некорректный URL',
    httpUrl: 'URL должен начинаться с http:// или https://',
    vinLength: 'VIN состоит ровно из 17 символов',
    vinFormat: 'Только латинские буквы и цифры, без I, O и Q',
    yearRange: 'Год от 1900 до 2100',
    fuelTankMax: 'Не более 1000 л',
    speedLimitMax: 'Не более 300 км/ч',
    dwellRange: 'От 1 до 1440 мин',
    latRange: 'Широта от −90 до 90',
    lonRange: 'Долгота от −180 до 180',
    radiusRange: 'Радиус от 10 до 100 000 м',
  },
};

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuValidation = WidenLeaves<typeof ruValidation>;
