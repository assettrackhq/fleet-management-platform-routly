/**
 * Maintenance, continued: costs, templates, document dates, and the states
 * the screens share — a disabled plan, a failed load, an attachment. Spread
 * into the `maintenance` namespace by `maintenance.ts`.
 */
export const enMaintenanceTools = {
  costs: 'Costs',
  costsEmpty: 'No work logged in this period.',
  costServices: 'Services',
  costParts: 'Parts',
  costLabour: 'Labour',
  costPer1000km: 'per 1,000 km',
  costDistance: 'Distance, km',

  templates: 'Templates',
  templatesHint: 'Reusable service shapes — stamp them onto machines, and push edits through.',
  templatesEmpty: 'No templates yet. Save a repeating service once, apply it everywhere.',
  newTemplate: 'New template',
  editTemplate: 'Edit template',
  templateHint: 'A template belongs to the fleet, not to one machine. Apply it to stamp plans.',
  templateSaved: 'Template saved',
  templateSaveFailed: 'Could not save the template',
  templateDeleted: 'Template deleted',
  templateDeleteFailed: 'Could not delete the template',
  deleteTemplateTitle: 'Delete template',
  deleteTemplateMessage: '“{{name}}” will be removed. Plans stamped from it stay, detached.',
  applyTemplate: 'Apply',
  applyTitle: 'Apply “{{name}}”',
  applyHint: 'Stamp plans onto the picked machines, the group, or both.',
  applyFailed: 'Could not apply the template',
  propagate: 'Push the edits to plans stamped from this template',
  propagateHint:
    'Only plans that still match the template change — a hand-tuned plan keeps its values.',

  documentsTitle: 'Documents',
  insuranceExpiry: 'Insurance until',
  inspectionExpiry: 'Inspection until',
  docExpired: 'Expired',
  docNotSet: 'Not set',

  exportAttachments: 'PDF with receipts',

  planDisabled: 'Disabled',
  loadFailed: 'Could not load maintenance data',
  loadFailedHint: 'Check the connection and try again.',
  currencyDefault: 'Organisation default',
  currencyInvalid: 'Three capital letters, for example EUR',
  openAttachment: 'Download {{name}}',
  deleteAttachmentTitle: 'Delete file',
  deleteAttachmentMessage: '“{{name}}” will be removed from this record.',
  attachmentDeleted: 'File deleted',
  attachmentDeleteFailed: 'Could not delete the file',
  attachmentOpenFailed: 'Could not download the file',
} as const;
