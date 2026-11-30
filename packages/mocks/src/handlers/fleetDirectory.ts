import { HttpResponse, http } from 'msw';
import { driverDetails, drivers, groups, paginate, vehicles } from '../data';
import { groupsTree } from '../operations';
import { json, pg, qp, search } from './support';

export const directoryHandlers = [
  // --- Drivers / groups ----------------------------------------------------
  http.get('*/v1/drivers/:id', ({ params }) => {
    const d = driverDetails.find((x) => x.id === params.id) ?? driverDetails[0];
    return json(d);
  }),
  http.get('*/v1/drivers', ({ request }) => {
    const { page, limit } = pg(request);
    const q = search(request);
    const isActive = qp(request, 'isActive');
    // The same four fields the real route searches, minus the driver key,
    // which the seed makes a random ten digits nobody would type.
    const rows = drivers
      .filter((d) =>
        q
          ? [d.name, d.phone, d.email, d.licenseNumber].some((field) =>
              field?.toLowerCase().includes(q)
            )
          : true
      )
      .filter((d) => (isActive === null ? true : d.isActive === (isActive === 'true')))
      .map((d) => ({
        ...d,
        vehicleCount: vehicles.filter((v) => v.driverId === d.id).length,
      }));
    return json(paginate(rows, page, limit));
  }),
  http.get('*/v1/groups/tree', () =>
    json({
      tree: groupsTree,
      meta: { total: groupsTree.length, limit: groupsTree.length, truncated: false },
    })
  ),
  http.get('*/v1/groups', ({ request }) => {
    const rows = groups.map((g) => ({
      ...g,
      parent: null,
      children: [],
      vehicleCount: vehicles.filter((v) => v.groupId === g.id).length,
      childCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));
    return json(paginate(rows, pg(request).page, pg(request).limit));
  }),
  // A group's properties: without it the fallback's empty page filled the edit form (#198).
  http.get('*/v1/groups/:id', ({ params }) => {
    const g = groups.find((x) => x.id === params.id);
    if (!g) return new HttpResponse(null, { status: 404 });
    const own = vehicles.filter((v) => v.groupId === g.id);
    const stamp = new Date().toISOString();
    return json({
      ...g,
      parent: null,
      children: [],
      vehicles: own.map((v) => ({
        id: v.id,
        name: v.name,
        plateNumber: v.plateNumber,
        isActive: v.isActive,
      })),
      vehicleCount: own.length,
      createdAt: stamp,
      updatedAt: stamp,
    });
  }),
];
