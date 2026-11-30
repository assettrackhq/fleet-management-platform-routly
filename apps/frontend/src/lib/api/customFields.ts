import type { CreateCustomField, CustomFieldDefinition, UpdateCustomField } from '@routly/shared';
import { createCrudApi } from './createCrudApi';

export const customFieldsApi = createCrudApi<
  { data: CustomFieldDefinition[] },
  CustomFieldDefinition,
  CreateCustomField,
  UpdateCustomField,
  { entity: 'VEHICLE' }
>({ basePath: '/v1/custom-fields' });
