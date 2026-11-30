import { costHandlers } from './costs';
import { fileHandlers } from './files';
import { planHandlers } from './plans';
import { recordHandlers } from './records';
import { summaryHandlers } from './summary';
import { templateHandlers } from './templates';

export const maintenanceHandlers = [
  ...summaryHandlers,
  ...planHandlers,
  ...recordHandlers,
  ...fileHandlers,
  ...costHandlers,
  ...templateHandlers,
];
