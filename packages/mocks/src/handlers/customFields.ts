import { CreateCustomFieldSchema, UpdateCustomFieldSchema } from '@routly/shared';
import { HttpResponse, http } from 'msw';
import { customFieldError, customFieldDefinitions as definitions } from '../customFields';
import { vehicles } from '../data';
import { fixtureUuid } from '../fixtureUuid';
import { json, problem, qp } from './support';

let sequence = 3;
export const customFieldHandlers = [
  http.get('*/v1/custom-fields', ({ request }) =>
    qp(request, 'entity') && qp(request, 'entity') !== 'VEHICLE'
      ? problem(400, 'Invalid entity')
      : json({
          data: [...definitions].sort(
            (a, b) => a.position - b.position || a.key.localeCompare(b.key)
          ),
        })
  ),
  http.post('*/v1/custom-fields', async ({ request }) => {
    if (qp(request, 'entity') && qp(request, 'entity') !== 'VEHICLE')
      return problem(400, 'Invalid entity');
    const parsed = CreateCustomFieldSchema.safeParse(await request.json());
    if (!parsed.success) return customFieldError(parsed.error.issues);
    if (definitions.some((def) => def.key === parsed.data.key))
      return problem(409, 'Key already exists');
    const stamp = new Date().toISOString();
    const row = {
      ...parsed.data,
      id: fixtureUuid(`custom_field_${sequence++}`),
      organizationId: fixtureUuid('org_demo_fleet'),
      createdAt: stamp,
      updatedAt: stamp,
    };
    definitions.push(row);
    return json(row, { status: 201 });
  }),
  http.patch('*/v1/custom-fields/:id', async ({ params, request }) => {
    const row = definitions.find((def) => def.id === params.id);
    if (!row) return problem(404, 'Custom field not found');
    const patch = UpdateCustomFieldSchema.safeParse(await request.json());
    if (!patch.success) return customFieldError(patch.error.issues);
    const { entity, key, label, type, required, options, position } = row;
    const merged = CreateCustomFieldSchema.safeParse({
      entity,
      key,
      label,
      type,
      required,
      options,
      position,
      ...patch.data,
    });
    if (!merged.success) return customFieldError(merged.error.issues);
    const removed = row.options?.filter((v) => !merged.data.options?.includes(v)) ?? [];
    const count = vehicles.filter((v) => removed.includes(String(v.customFields?.[key]))).length;
    if (count) return problem(409, `${count} vehicle(s) use an option being removed`);
    Object.assign(row, merged.data, { updatedAt: new Date().toISOString() });
    return json(row);
  }),
  http.delete('*/v1/custom-fields/:id', ({ params }) => {
    const index = definitions.findIndex((def) => def.id === params.id);
    const row = definitions[index];
    if (!row) return problem(404, 'Custom field not found');
    for (const vehicle of vehicles) delete vehicle.customFields?.[row.key];
    definitions.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
