import type { Translation } from '../en';

export const error: Translation['error'] = {
  title: 'Algo se rompió',
  body: 'Esta pantalla no se pudo dibujar. No se ha perdido nada; reintentar suele bastar.',
  retry: 'Reintentar',
};

export const common: Translation['common'] = {
  loading: 'Cargando',
  all: 'Todos',
  cancel: 'Cancelar',
  back: 'Atrás',
  today: 'Hoy',
  days7: '7 días',
  days30: '30 días',
  days90: '90 días',
  trip_one: '{{count}} viaje',
  trip_other: '{{count}} viajes',
  notScored: 'Sin puntuar',
  none: 'Ninguno',
  version: 'Versión',
  offline: 'Sin conexión: mostrando los últimos datos recibidos',
  /** Un valor ausente: una fecha desconocida, un conductor sin puntuar. */
  notAvailable: '—',
};

export const auth: Translation['auth'] = {
  title: 'Routly Fleet',
  tagline: 'Tu flota, en el mapa y en los informes',
  email: 'Correo electrónico',
  emailPlaceholder: 'tu@empresa.com',
  password: 'Contraseña',
  signIn: 'Iniciar sesión',
  signingIn: 'Iniciando sesión…',
  couldNotSignIn: 'No se pudo iniciar sesión',
  showPassword: 'Mostrar la contraseña',
  hidePassword: 'Ocultar la contraseña',
  or: 'o',
  demoSignIn: 'Explorar la flota de demostración',
  demoOpening: 'Abriendo la demostración…',
  demoExplainer: 'Datos de ejemplo, sin cuenta. Cierra sesión para volver aquí.',
  adminCreatesAccounts:
    'Las cuentas las crea tu administrador.\nContacta con él para obtener acceso.',
};

export const tabs: Translation['tabs'] = {
  live: 'En vivo',
  timeline: 'Cronología',
  reports: 'Informes',
  settings: 'Ajustes',
};
