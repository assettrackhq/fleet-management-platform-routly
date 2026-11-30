import type { UserRole } from '@routly/shared';
import type { LucideIcon } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { barNav, SIDEBAR_NAV, visibleNav } from '@/components/layout/navItems';

/**
 * A plain user used to see Access and Integrations, click them, and learn the
 * rule by collecting a 403 from an API call they never knowingly made. The
 * floors here mirror the guards the routes actually carry: grants and webhooks
 * are `requireManager`, event types are `requireAdmin`.
 */

const labels = (role: Parameters<typeof visibleNav>[0]) =>
  visibleNav(role).flatMap((node) =>
    node.items ? node.items.map((e) => e.labelKey) : [node.labelKey]
  );

describe('navigation visible to a role', () => {
  it('hides everything gated from a plain user', () => {
    const seen = labels('USER');
    expect(seen).not.toContain('access');
    expect(seen).not.toContain('integrations');
    expect(seen).not.toContain('alerts');
  });

  it('keeps Setup from anyone below an admin', () => {
    for (const role of ['USER', 'MANAGER'] as const) {
      const seen = labels(role);
      expect(seen).not.toContain('vehicles');
      expect(seen).not.toContain('access');
      expect(visibleNav(role).some((node) => node.labelKey === 'setup')).toBe(false);
    }
  });

  it('puts the numbers in the workspace rather than a group of their own', () => {
    const topLevel = visibleNav('USER').map((node) => node.labelKey);
    expect(topLevel).toEqual(expect.arrayContaining(['reportsOverview', 'ecoDriving']));
    expect(topLevel).not.toContain('reports');
  });

  it('keeps upkeep in the workspace, where everyday work is read from', () => {
    // It used to sit under Setup, which put what is due behind an admin floor.
    expect(visibleNav('USER').map((node) => node.labelKey)).toContain('maintenance');
    const setup = SIDEBAR_NAV.find((node) => node.labelKey === 'setup');
    expect(setup?.items?.map((entry) => entry.labelKey)).not.toContain('maintenance');
  });

  it('gives event setup and the live panel an icon each', () => {
    // All three were the same bell, so the rail said nothing about which row
    // configured an event, which routed an alert, and which listed them.
    const entries = SIDEBAR_NAV.flatMap(
      (node): { labelKey: string; icon: LucideIcon }[] => node.items ?? [node]
    );
    const icons = ['alertsPanel', 'alerts'].map(
      (key) => entries.find((entry) => entry.labelKey === key)?.icon
    );
    expect(icons.filter(Boolean)).toHaveLength(2);
    expect(new Set(icons).size).toBe(2);
  });

  it('shows an admin everything', () => {
    const seen = labels('ADMIN');
    expect(seen).toContain('alerts');
    expect(seen).toContain('access');
    expect(seen).toContain('integrations');
  });

  it('leaves the everyday destinations alone for everyone', () => {
    for (const role of ['USER', 'MANAGER', 'ADMIN', 'SUPER_ADMIN'] as const) {
      const seen = labels(role);
      expect(seen).toContain('live');
      expect(seen).toContain('trips');
      expect(seen).toContain('fuel');
    }
  });

  it('shows nothing gated before the role is known', () => {
    const seen = labels(undefined);
    expect(seen).toContain('live');
    expect(seen).not.toContain('access');
  });

  it('drops a group rather than opening it onto an empty list', () => {
    // Every entry under Setup that a USER may not see is filtered; the group
    // must not survive as an empty row.
    for (const node of visibleNav('USER')) {
      if (node.items) expect(node.items.length).toBeGreaterThan(0);
    }
  });

  it('does not quietly drop an entry that carries no floor', () => {
    // A top-level node is either a group (count its `items`) or a destination
    // of its own (count the node). Only a group carries `to: undefined`, and a
    // gated group takes every entry under it along.
    const ungated = SIDEBAR_NAV.flatMap((n): { minRole?: string }[] =>
      n.minRole ? [] : n.items ? n.items : n.to ? [n] : []
    ).filter((e) => !e.minRole).length;
    const seenByUser = labels('USER').length;
    expect(seenByUser).toBe(ungated);
  });

  /**
   * What the bottom bar on a phone renders: the workspace entries marked for
   * it. `barNav` reads them from `visibleNav` rather than keeping a list, so a
   * module switched off or an entry above the user's role disappears from the
   * bar and the rail together — a second list would be a second thing to forget.
   */
  describe('the phone bar', () => {
    const barEntries = (role: UserRole | undefined, modules = {}) => barNav(role, modules);

    it('shows the everyday destinations and none of the configured-once groups', () => {
      const labels = barEntries('ADMIN').map((node) => node.labelKey);

      expect(labels).toContain('live');
      expect(labels).toContain('trips');
      expect(labels).not.toContain('reportsOverview');
      expect(labels).not.toContain('maintenance');
      expect(labels).not.toContain('setup');
    });

    it('drops a destination whose module the fleet switched off', () => {
      const withoutFuel = barEntries('ADMIN', { fuel: false }).map((n) => n.labelKey);

      expect(withoutFuel).not.toContain('fuel');
      expect(withoutFuel).toContain('live');
    });

    it('stays short enough to fit across a phone', () => {
      // Five is the bar's width: four destinations and the "More" button that
      // opens the rail. A sixth would either squeeze the labels to nothing or
      // scroll, and a navigation bar that scrolls hides its own destinations.
      expect(barEntries('SUPER_ADMIN').length).toBeLessThanOrEqual(4);
    });
  });
});
