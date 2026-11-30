import type { Translation } from '../en';

export const reports: Translation['reports'] = {
  lastRun: 'Última ejecución {{when}}',
  neverRun: 'Nunca ejecutado',
  nothingToShare: 'No hay nada que compartir',
  sharingUnavailable: 'Compartir no está disponible en este dispositivo',
  title: 'Informes',
  templateCount: '{{count}} plantillas',
  noTemplates: 'No hay plantillas de informes: crea una en la aplicación web',
  systemTemplate: 'Plantilla del sistema',
  run: 'Ejecutar {{period}}',
  running: 'Ejecutando…',
  share: 'Compartir como CSV',
  preparing: 'Preparando…',
  noRows: 'No hay filas en este periodo',
  showingFirst: 'Mostrando las primeras {{shown}} de {{total}}. Al compartir se envían todas.',
  gone: 'Este informe ya no existe.',
  couldNotShare: 'No se pudo compartir',
  period: 'Periodo del informe',
  widgets: 'Qué vigilar',
  choose: 'Elegir',
  chooseWidgets: 'Elegir qué recuentos mostrar',
  noWidgets: 'Sin recuentos elegidos. Elige lo que importa en esta flota.',
  catalogue: 'Informes listos',
  catalogueHint: 'Toca uno para ejecutarlo en el periodo de arriba.',
  openSaved: 'Plantillas de informes',
  categories: {
    activity: 'Actividad',
    safety: 'Seguridad',
    fuel: 'Combustible y ralentí',
    fleet: 'Flota y asignación',
  },
  presets: {
    drivingActivity: {
      name: 'Actividad de conducción',
      description: 'Viajes, distancia y velocidad de cada vehículo en el periodo.',
    },
    tripHistory: {
      name: 'Historial de viajes',
      description: 'Cada viaje completado, con distancia, duración y velocidad.',
    },
    dailyBreakdown: {
      name: 'Día a día',
      description: 'Los mismos totales de flota, desglosados por día natural.',
    },
    stopHistory: {
      name: 'Historial de paradas',
      description: 'Dónde pararon y aparcaron los vehículos, y durante cuánto tiempo.',
    },
    safetySummary: {
      name: 'Resumen de seguridad',
      description: 'Frenadas, aceleraciones y giros bruscos y excesos de velocidad por vehículo.',
    },
    driverScorecard: {
      name: 'Puntuación de conductores',
      description:
        'Ordena a los conductores por su puntuación de conducción, con los incidentes que la explican.',
    },
    speedingEvents: {
      name: 'Excesos de velocidad',
      description: 'Cada exceso, con la velocidad alcanzada y el límite.',
    },
    harshDriving: {
      name: 'Registro de conducción brusca',
      description: 'Cada frenada, aceleración y giro brusco, en orden.',
    },
    engineIdling: {
      name: 'Ralentí del motor',
      description: 'Tiempo quemado con el motor en marcha y el vehículo parado.',
    },
    fuelEvents: {
      name: 'Repostajes y pérdidas',
      description: 'Eventos de repostaje y de pérdida de combustible, con volúmenes.',
    },
    fuelLosses: {
      name: 'Sospecha de robo de combustible',
      description: 'Caídas de nivel que no parecen consumo.',
    },
    groupSummary: {
      name: 'Por grupo de vehículos',
      description: 'Los mismos totales de actividad agrupados por grupo en vez de por vehículo.',
    },
    geofenceVisits: {
      name: 'Visitas a zonas',
      description: 'Llegadas y salidas de tus bases, obras y clientes.',
    },
    eventsSummary: {
      name: 'Todo lo ocurrido',
      description: 'Todos los eventos de la flota, del más reciente al más antiguo.',
    },
    driverAssignment: {
      name: 'Historial de asignación',
      description: 'Cuándo cambió el conductor al volante, y a quién.',
    },
  },
};
