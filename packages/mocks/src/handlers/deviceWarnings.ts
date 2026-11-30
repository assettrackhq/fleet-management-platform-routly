import { isValidImei } from '@routly/shared';

export function deviceWarnings(ident: string | null) {
  return [{ code: isValidImei(ident ?? '') ? 'IDENT_SILENT' : 'IDENT_FORMAT' }];
}
