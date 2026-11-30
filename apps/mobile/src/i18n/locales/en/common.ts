export const error = {
  title: 'Something broke',
  body: 'This screen could not be drawn. Nothing has been lost — trying again usually clears it.',
  retry: 'Try again',
} as const;

export const common = {
  loading: 'Loading',
  all: 'All',
  cancel: 'Cancel',
  back: 'Back',
  today: 'Today',
  days7: '7 days',
  days30: '30 days',
  days90: '90 days',
  trip_one: '{{count}} trip',
  trip_other: '{{count}} trips',
  notScored: 'Not scored',
  none: 'None',
  version: 'Version',
  offline: 'Offline — showing the last data received',
  /** A value that is missing: an unknown date, an unscored driver. */
  notAvailable: '—',
} as const;

export const auth = {
  title: 'Routly Fleet',
  tagline: 'Your fleet, on the map and in reports',
  email: 'Email',
  emailPlaceholder: 'you@company.com',
  password: 'Password',
  signIn: 'Sign in',
  signingIn: 'Signing in…',
  couldNotSignIn: 'Could not sign in',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  or: 'or',
  demoSignIn: 'Explore the demo fleet',
  demoOpening: 'Opening the demo…',
  demoExplainer: 'Sample data, no account needed. Sign out to come back here.',
  adminCreatesAccounts: 'Accounts are created by your administrator.\nContact them for access.',
} as const;

export const tabs = {
  live: 'Live',
  timeline: 'Timeline',
  reports: 'Reports',
  settings: 'Settings',
} as const;
