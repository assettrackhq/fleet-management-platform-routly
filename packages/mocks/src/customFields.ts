import { buildCustomFieldsSchema, type CustomFieldDefinition } from '@routly/shared';
import { fixtureUuid } from './fixtureUuid';
import { json } from './handlers/support';

const stamp = '2026-10-20T00:00:00.000Z';
export const customFieldDefinitions: CustomFieldDefinition[] = [
  {
    key: 'cost_centre',
    label: 'Cost centre',
    type: 'SELECT',
    required: true,
    options: ['North', 'South', 'Depot'],
  },
  {
    key: 'leasing_contract_no',
    label: 'Leasing contract no.',
    type: 'TEXT',
    required: false,
    options: null,
  },
  {
    key: 'tachograph_calibration_due',
    label: 'Tachograph calibration due',
    type: 'DATE',
    required: false,
    options: null,
  },
].map(
  (def, position) =>
    ({
      ...def,
      id: fixtureUuid(`custom_field_${position}`),
      organizationId: fixtureUuid('org_demo_fleet'),
      entity: 'VEHICLE',
      position,
      createdAt: stamp,
      updatedAt: stamp,
    }) as CustomFieldDefinition
);

export function validateDemoCustomFields(value: unknown) {
  return buildCustomFieldsSchema(customFieldDefinitions).safeParse(value);
}

export function customFieldError(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
  prefix = ''
) {
  return json(
    {
      type: 'about:blank',
      title: 'Bad Request',
      status: 400,
      errorCode: 'VALIDATION_ERROR',
      detail: 'Invalid custom fields',
      errors: issues.map((issue) => ({
        field: `${prefix}${issue.path.join('.')}`,
        message: issue.message,
      })),
    },
    { status: 400 }
  );
}
