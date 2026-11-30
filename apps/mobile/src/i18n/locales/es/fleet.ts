import type { Translation } from '../en';

export const fleet: Translation['fleet'] = {
  fitAll: 'Ver todos',
  vehicles: 'Vehículos',
  drivers: 'Conductores',
  searchVehicles: 'Buscar por nombre, matrícula o conductor',
  searchDrivers: 'Buscar conductores',
  noVehicles: 'Todavía no hay vehículos',
  noMatches: 'Nada coincide con este filtro',
  noDrivers: 'Todavía no hay conductores',
  showZones: 'Mostrar zonas',
  hideZones: 'Ocultar zonas',
  alerts: 'Alertas',
  myLocation: 'Mi ubicación',
  group: 'Grupo',
  allGroups: 'Todos los grupos',
  filterByGroup: 'Filtrar por grupo',
  filterByStatus: 'Filtrar vehículos por estado',
  showVehiclesOrDrivers: 'Mostrar vehículos o conductores',
  noVehicleAssigned: 'Sin vehículo asignado',
};

export const map: Translation['map'] = {
  webTitle: 'Vista de mapa',
  webBody_zero: 'El mapa se muestra en la app de iOS y Android.',
  webBody_one: 'El mapa se muestra en la app de iOS y Android. Mostrando {{count}} vehículo.',
  webBody_other: 'El mapa se muestra en la app de iOS y Android. Mostrando {{count}} vehículos.',
  webMore_one: '+{{count}} vehículo más',
  webMore_other: '+{{count}} vehículos más',
};

export const time: Translation['time'] = {
  justNow: 'ahora mismo',
  minutesAgo: 'hace {{value}} min',
  hoursAgo: 'hace {{value}} h',
  daysAgo: 'hace {{value}} d',
  seconds: '{{value}} s',
  minutes: '{{value}} min',
  hoursMinutes: '{{hours}} h {{minutes}} min',
};

export const status: Translation['status'] = {
  moving: 'En marcha',
  idle: 'Ralentí',
  parked: 'Detenido',
  offline: 'Sin señal',
};

export const statusTowed: Translation['statusTowed'] = {
  moving: 'En movimiento',
  idle: 'En movimiento',
  parked: 'En reposo',
  offline: 'Sin señal',
};

export const vehicle: Translation['vehicle'] = {
  unnamed: 'Sin nombre',
  title: 'Vehículo',
  today: 'Hoy',
  distance: 'Distancia',
  trips: 'Viajes',
  idling: 'Ralentí',
  speeding: 'Exceso de velocidad',
  recentEvents: 'Eventos recientes',
  viewAll: 'Ver todo',
  lastReported: 'Último reporte {{when}}',
  fuel: 'Combustible',
  fuelInDays: '{{amount}} en 7 días',
  drivingScore: 'Puntuación de conducción',
  scoreOverDays: '{{level}} en 7 días',
  harshSummary: '{{stops}} frenadas bruscas · {{starts}} aceleraciones bruscas',
};

export const driver: Translation['driver'] = {
  unassigned: 'Sin asignar',
  title: 'Conductor',
  call: 'Llamar',
  message: 'Mensaje',
  emailAction: 'Correo',
  open: 'Abrir',
  drivingLast7: 'Conducción, últimos 7 días',
  driving: 'Conducción',
  harshEvents: 'Eventos bruscos',
  recentTrips: 'Viajes recientes',
  licence: 'Permiso de conducir',
};

export const zone: Translation['zone'] = {
  events: {
    enter: 'Entró',
    exit: 'Salió',
    leftTooSoon: 'Salió demasiado pronto',
    overstayed: 'Se quedó de más',
    speedingInside: 'Exceso de velocidad dentro',
    atSpeed: 'a {{speed}} km/h',
  },
  title: 'Zona',
  radius: 'Radio',
  shape: 'Forma',
  polygon: 'Polígono',
  speedLimit: 'Límite de velocidad',
  visits: 'Visitas',
  averageStay: 'Estancia media',
  alertsOn: 'Alertas al',
  entry: 'entrar',
  exit: 'salir',
  recentActivity: 'Actividad reciente',
  nothingCrossed: 'Todavía no ha pasado nada por esta zona',
};
