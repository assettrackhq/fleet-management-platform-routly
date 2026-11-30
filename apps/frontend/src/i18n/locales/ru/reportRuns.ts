export const ruReportRuns = {
  resultTitle: 'Результат отчёта',
  openWindow: 'Открыть в новом окне',
  runTemplate: 'Запустить «{{name}}»',
  from: 'С',
  to: 'По',
  rows: 'Строки',
  rowCount: '{{count}} строк',
  generatedAt: 'Сформирован',
  trigger: 'Способ запуска',
  requestedBy: 'Кто запустил',
  runs: 'Запуски',
  runDuration: '{{seconds}} с',
  viewResult: 'Посмотреть результат',
  rerun: 'Повторить с теми же параметрами',
  resultExpired:
    'Срок хранения результата истёк. Повторите запуск с теми же параметрами, чтобы сформировать отчёт заново.',
  resultRestricted: 'У вас нет доступа к набору машин, вошедших в этот результат.',
  resultLimited:
    'Результаты ограничены. Найдено записей: {{count}}. Уменьшите период или уточните фильтры, чтобы увидеть остальные.',
  runLoadFailed: 'Не удалось загрузить запуск отчёта',
  runStatus: {
    QUEUED: 'В очереди',
    RUNNING: 'Выполняется',
    SUCCEEDED: 'Выполнен',
    FAILED: 'Ошибка',
  },
  triggers: { MANUAL: 'Вручную', SCHEDULE: 'По расписанию', API: 'API' },
};
