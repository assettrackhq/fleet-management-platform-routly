import {
  Activity,
  BellRing,
  ChartLine,
  FileText,
  Fuel,
  History,
  KeyRound,
  LayoutPanelTop,
  MapPin,
  MapPinHouse,
  Plug,
  Radar,
  Route,
  SlidersHorizontal,
  Terminal,
  Users,
  Wrench,
} from 'lucide-react';
import type { NavEntry, NavNode } from './types';

/**
 * Navigation model, grouped the way a fleet manager works rather than the way
 * the data is stored.
 *
 * Icons are FleetTab's, taken from its `navigation-config.tsx` where the two
 * products name the same thing: the map is a MapPinHouse, trips a Route,
 * reports a FileText, Eco-Driving a ChartLine, the vehicle list an Activity
 * (its "Assets"). The rest — fuel, zones, alerts, access, integrations — have
 * no counterpart there, so they keep an icon from the same lucide family.
 *
 * Two sections: the workspace — what you look at and the numbers it adds up
 * to, which each person may reorder and trim — and Setup, what an admin
 * configures once. The
 * previous menu had fifteen flat entries, three of which ("Event Constructor",
 * "Event Categories", "Event Types") were one idea split by schema, three of
 * which (KPI / Analytics / Reports) all just produced numbers, and two of
 * which (Fleet / Vehicles) were both about vehicles.
 *
 * Labels come from i18n keys, never literal strings.
 */

/**
 * The workspace: everyday work first, then everything that produces numbers.
 * Reports are not a group of their own: a label would only repeat what the
 * three entries already say.
 */
const WORKSPACE_NAV: NavEntry[] = [
  {
    to: '/dashboard',
    labelKey: 'live',
    hintKey: 'live',
    icon: MapPinHouse,
    alsoActiveOn: ['/dashboard/vehicles/'],
    isInBar: true,
  },
  { to: '/dashboard/trips', labelKey: 'trips', hintKey: 'trips', icon: Route, isInBar: true },
  // Everything that happened, in one table: parkings, visits, alerts, the
  // configured events. Out of the phone bar, which holds four.
  { to: '/dashboard/events', labelKey: 'events', hintKey: 'events', icon: History },
  {
    to: '/dashboard/fuel',
    labelKey: 'fuel',
    hintKey: 'fuel',
    icon: Fuel,
    module: 'fuel',
    isInBar: true,
  },
  // The panel, not the configuration: what is wrong right now is everyday work,
  // and it is the same list for everyone rather than one person's bell.
  {
    to: '/dashboard/alerts',
    labelKey: 'alertsPanel',
    hintKey: 'alertsPanel',
    icon: BellRing,
    module: 'alerts',
    isInBar: true,
  },
  // Upkeep is everyday work — what is due and what is overdue is read as often
  // as the fuel, not configured once. It stays out of the phone bar, which
  // holds four destinations and would scroll with a fifth: see the test.
  {
    to: '/dashboard/maintenance',
    labelKey: 'maintenance',
    hintKey: 'maintenance',
    icon: Wrench,
    module: 'maintenance',
  },
  { to: '/dashboard/kpi', labelKey: 'reportsOverview', icon: LayoutPanelTop, module: 'kpi' },
  { to: '/dashboard/reports', labelKey: 'reportsBuilder', icon: FileText, module: 'reports' },
  { to: '/dashboard/eco-driving', labelKey: 'ecoDriving', icon: ChartLine, module: 'ecoDriving' },
];

/** Configured once, then rarely touched — and only by an admin. */
const SETUP_NAV: NavEntry[] = [
  {
    to: '/dashboard/vehicles/manage',
    labelKey: 'vehicles',
    hintKey: 'vehicles',
    icon: Activity,
    alsoActiveOn: ['/dashboard/vehicles/groups'],
  },
  {
    to: '/dashboard/drivers',
    labelKey: 'drivers',
    hintKey: 'drivers',
    icon: Users,
    module: 'drivers',
  },
  {
    to: '/dashboard/geofences',
    labelKey: 'zones',
    hintKey: 'zones',
    icon: MapPin,
    module: 'geofences',
  },
  {
    // Detection: which events exist and at what threshold they fire. A radar
    // rather than a third bell — detection, delivery and the live panel were
    // one icon, and a rail of identical bells says nothing about which is which.
    to: '/dashboard/admin/events/types',
    labelKey: 'alerts',
    hintKey: 'alerts',
    icon: Radar,
    alsoActiveOn: ['/dashboard/admin/events'],
    minRole: 'MANAGER',
  },
  {
    to: '/dashboard/admin/access',
    labelKey: 'access',
    hintKey: 'access',
    icon: KeyRound,
    // The page reads the manager-scoped /v1/admin/grants/users, not the
    // SUPER_ADMIN cross-org list, so a manager can work here.
    minRole: 'MANAGER',
  },
  {
    to: '/dashboard/admin/webhooks',
    labelKey: 'integrations',
    hintKey: 'integrations',
    icon: Plug,
    minRole: 'MANAGER',
  },
  {
    to: '/dashboard/admin/api-keys',
    labelKey: 'apiKeys',
    hintKey: 'apiKeys',
    icon: Terminal,
    // ADMIN, not MANAGER: a key can be issued at the holder's own role, so
    // whoever can mint one can hand out their own authority.
    minRole: 'ADMIN',
  },
];

export const SIDEBAR_NAV: NavNode[] = [
  // Spread whole rather than picked apart. The picked version dropped `module`
  // and `minRole`, so a fleet that switched Fuel off still saw Fuel in the
  // rail — `visibleNav` filters on fields this list had already thrown away.
  ...WORKSPACE_NAV.map((entry) => ({ ...entry })),
  // The group carries its own floor: below ADMIN the whole of Setup is gone,
  // not just the entries that carry one.
  { labelKey: 'setup', icon: SlidersHorizontal, minRole: 'ADMIN', items: SETUP_NAV },
];
