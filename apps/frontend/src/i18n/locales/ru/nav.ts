const nav = {
  // Ежедневная работа
  live: 'Онлайн',
  trips: 'Поездки',
  fuel: 'Топливо',
  reports: 'Отчёты',
  // Разделы отчётов
  reportsOverview: 'Дашборд',
  reportsBuilder: 'Шаблоны отчётов',
  ecoDriving: 'Эко-вождение',
  // Настройка
  setup: 'Настройка',
  vehicles: 'Транспорт',
  drivers: 'Водители',
  zones: 'Места и зоны',
  alerts: 'Настройка событий',
  events: 'События',
  alertsPanel: 'Оповещения',
  alertsRules: 'Правила оповещений',
  access: 'Доступ',
  integrations: 'Интеграции',
  apiKeys: 'Ключи API',
  maintenance: 'Обслуживание',
  // Оболочка приложения
  brandTagline: 'Мониторинг автопарка',
  account: 'Аккаунт',
  profile: 'Профиль',
  settings: 'Настройки',
  signOut: 'Выйти',
  installApp: 'Установить приложение',
  install: 'Установить',
  installDescription: 'Установите Routly для быстрого доступа с домашнего экрана.',
  installIos: 'Нажмите значок «Поделиться» <share/>, затем «На экран Домой».',
  installClose: 'Скрыть подсказку об установке',
  more: 'Ещё',
  openMenu: 'Открыть меню',
  closeMenu: 'Закрыть меню',
  collapseSidebar: 'Свернуть',
  expandSidebar: 'Развернуть',
  everyday: 'Рабочее пространство',
  editWorkspace: 'Настроить рабочее пространство',
  editDone: 'Готово',
  editReset: 'Сбросить',
  editHidden: 'Скрытые',
  moveUp: 'Выше',
  moveDown: 'Ниже',
  hideEntry: 'Убрать из меню',
  showEntry: 'Вернуть в меню',
  appearance: 'Оформление',
  themeLight: 'Светлая',
  themeDark: 'Тёмная',
  demoTitle: 'Это демо',
  demoBody:
    'Один вымышленный автопарк. Все экраны работают, и ничего из сделанного здесь не покидает браузер.',
};

const navHints = {
  live: 'Где сейчас машины',
  trips: 'История поездок и треки',
  fuel: 'Заправки, сливы и расход',
  reports: 'Числа и выгрузки',
  vehicles: 'Машины и группы',
  drivers: 'Водители и назначения',
  zones: 'Депо, точки клиентов и географические зоны',
  alerts: 'Какие события бывают и когда срабатывают',
  events: 'Всё, что произошло в парке',
  alertsPanel: 'Что сейчас не так в парке',
  access: 'Пользователи и права',
  integrations: 'Передача данных в другие системы',
  apiKeys: 'Доступ к API для внешних систем',
  maintenance: 'Что пора обслужить и что уже просрочено',
};

export const ruNav = {
  nav,
  navHints,
};

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuNav = WidenLeaves<typeof ruNav>;
