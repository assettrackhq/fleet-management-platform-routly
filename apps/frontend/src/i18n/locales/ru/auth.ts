export const ruAuth = {
  auth: {
    signIn: 'Вход',
    welcome: 'Добро пожаловать в Routly',
    subtitle: 'Войдите, чтобы видеть автопарк на карте и в отчётах.',
    email: 'Почта',
    password: 'Пароль',
    submit: 'Войти',
    submitting: 'Входим…',
    or: 'или',
    ssoSubmit: 'Войти через {{name}}',
    ssoFailed: 'Не удалось начать вход через провайдера',
    failed: 'Не удалось войти',
    signOutFailed: 'Не удалось выйти',
    sessionExpired: 'Сеанс истёк. Войдите снова.',
    serverUnreachable: 'Нет связи с сервером',
    serverUnreachableHint:
      'Проверьте соединение и повторите. Если это новая установка, проверьте адрес API.',
    showPassword: 'Показать пароль',
    hidePassword: 'Скрыть пароль',
    emailRequired: 'Введите почту',
    emailInvalid: 'Это не похоже на адрес почты',
    passwordRequired: 'Введите пароль',
    passwordTooShort: 'В пароле не меньше 8 символов',
    inviteOnly: 'Учётные записи создаёт администратор. Обратитесь к нему за доступом.',
    forbiddenDescription:
      'Раздел доступен администраторам. Обратитесь к своему, если он вам нужен.',
    needHelp: 'Нужна помощь?',
    developedBy: 'от Asset Track',
    secureAccess: 'Защищённый вход',
    tagline: 'Управление автопарком — без лишнего.',
    live: 'Сейчас',
    pages: {
      map: 'Карта',
      trips: 'Поездки',
      fuel: 'Топливо',
      reports: 'Отчёты',
    },
  },
};

type WidenLeaves<T> = { [K in keyof T]: T[K] extends string ? string : WidenLeaves<T[K]> };
export type RuAuth = WidenLeaves<typeof ruAuth>;
