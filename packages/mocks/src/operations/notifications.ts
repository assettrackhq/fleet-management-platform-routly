import { faker, id, iso, vehicles } from '../data';

/** The notification feed, and how much of it is still unread. */

const NOTIF: [string, string, string][] = [
  ['SPEEDING', 'Speeding detected', 'WARNING'],
  ['HARSH_BRAKING', 'Harsh braking', 'WARNING'],
  ['FUEL_DRAIN', 'Possible fuel theft', 'CRITICAL'],
  ['GEOFENCE_ENTER', 'Entered depot zone', 'INFO'],
  ['GEOFENCE_EXIT', 'Left customer site', 'INFO'],
  ['IDLE', 'Excessive idling', 'WARNING'],
  ['MAINTENANCE_DUE', 'Service due soon', 'INFO'],
  ['MAINTENANCE_OVERDUE', 'Service overdue', 'WARNING'],
  ['DOCUMENT_EXPIRING', 'Document expiring soon', 'WARNING'],
  ['DOCUMENT_EXPIRED', 'Document expired', 'CRITICAL'],
  ['OFFLINE', 'Device went offline', 'CRITICAL'],
];

export const notifications = Array.from({ length: 16 }, (_, i) => {
  const v = faker.helpers.arrayElement(vehicles);
  const [type, title, severity] = faker.helpers.arrayElement(NOTIF);
  return {
    id: id('ntf'),
    type,
    title,
    message: `${title} — ${v.name} (${v.plateNumber})`,
    severity,
    vehicleId: v.id,
    vehicle: { id: v.id, name: v.name, plateNumber: v.plateNumber },
    eventId: null,
    data: {},
    isRead: i >= 3,
    readAt: i >= 3 ? iso(faker.date.recent({ days: 2 })) : null,
    createdAt: iso(faker.date.recent({ days: 3 })),
  };
}).sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const unreadCount = notifications.filter((n) => !n.isRead).length;
