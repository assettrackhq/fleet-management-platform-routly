/** Раздел «Водители». Общие слова — в `common.*`. */
export const ruDrivers = {
  drivers: {
    title: 'Водители',
    add: 'Добавить водителя',
    refresh: 'Обновить список',
    search: 'Поиск по имени, телефону, почте…',
    loading: 'Загрузка водителей…',
    emptyTitle: 'Водителей пока нет',
    emptyHint:
      'Назначайте водителей на транспорт, чтобы видеть, кто был за рулём в каждой поездке.',
    notFound: 'Водители не найдены',
    contact: 'Контакты',
    license: 'Права',
    licenseNumber: 'Номер прав',
    licenseExpiry: 'Права действительны до',
    licenseExpiryShort: 'Права до',
    assignments: 'Назначения',
    recentAssignments: 'Недавние',
    noAssignments: 'Назначений пока не было',
    assignmentNow: 'сейчас',
    namePlaceholder: 'Имя водителя',
    licenseNumberPlaceholder: 'DL-123456',
    emailPlaceholder: 'driver@example.com',
    phone: 'Телефон',
    email: 'Электронная почта',
    actionsMenu: 'Открыть меню действий',
    deactivateTitle: 'Деактивировать водителя',
    created: 'Водитель добавлен',
    updated: 'Водитель сохранён',
    createFailed: 'Не удалось добавить водителя',
    updateFailed: 'Не удалось сохранить водителя',
    deactivated: 'Водитель деактивирован',
    deactivateFailed: 'Не удалось деактивировать водителя',
    statusActive: 'Активен',
    statusInactive: 'Неактивен',
    licenseExpired: '(истекли)',
    driver: 'Водитель',
    fullName: 'Имя',
    edit: 'Изменить водителя',
    noneAvailable: 'Нет доступных водителей',
    deactivateMessage:
      'Деактивировать «{{name}}»? Водитель станет неактивным, позже его можно вернуть.',
  },
};

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuDrivers = WidenLeaves<typeof ruDrivers>;
