/**
 * Maintenance, continued: costs, templates, document dates, and the states
 * the screens share — a disabled plan, a failed load, an attachment. Spread
 * into the `maintenance` namespace by `maintenance.ts`.
 */
export const ruMaintenanceTools = {
  costs: 'Затраты',
  costsEmpty: 'За период работ нет.',
  costServices: 'Работы',
  costParts: 'Запчасти',
  costLabour: 'Работа',
  costPer1000km: 'на 1000 км',
  costDistance: 'Пробег, км',

  templates: 'Шаблоны',
  templatesHint: 'Готовые регламенты — применяйте к машинам и рассылайте правки.',
  templatesEmpty: 'Шаблонов пока нет. Опишите повторяющуюся работу один раз.',
  newTemplate: 'Новый шаблон',
  editTemplate: 'Изменить шаблон',
  templateHint: 'Шаблон принадлежит парку, а не одной машине. Применение создаёт регламенты.',
  templateSaved: 'Шаблон сохранён',
  templateSaveFailed: 'Не удалось сохранить шаблон',
  templateDeleted: 'Шаблон удалён',
  templateDeleteFailed: 'Не удалось удалить шаблон',
  deleteTemplateTitle: 'Удалить шаблон',
  deleteTemplateMessage: 'Шаблон «{{name}}» будет удалён. Созданные регламенты останутся.',
  applyTemplate: 'Применить',
  applyTitle: 'Применить «{{name}}»',
  applyHint: 'Создать регламенты для выбранных машин, группы или тех и других.',
  applyFailed: 'Не удалось применить шаблон',
  propagate: 'Разослать правки в регламенты, созданные из этого шаблона',
  propagateHint: 'Меняются только регламенты, совпадающие с шаблоном, — ручные правки сохраняются.',

  documentsTitle: 'Документы',
  insuranceExpiry: 'Страховка до',
  inspectionExpiry: 'Техосмотр до',
  docExpired: 'Просрочено',
  docNotSet: 'Не указано',

  exportAttachments: 'PDF с чеками',

  planDisabled: 'Отключён',
  loadFailed: 'Не удалось загрузить данные ТО',
  loadFailedHint: 'Проверьте соединение и попробуйте ещё раз.',
  currencyDefault: 'Как в организации',
  currencyInvalid: 'Три заглавные буквы, например EUR',
  openAttachment: 'Скачать {{name}}',
  deleteAttachmentTitle: 'Удалить файл',
  deleteAttachmentMessage: '«{{name}}» будет удалён из записи.',
  attachmentDeleted: 'Файл удалён',
  attachmentDeleteFailed: 'Не удалось удалить файл',
  attachmentOpenFailed: 'Не удалось скачать файл',
} as const;
