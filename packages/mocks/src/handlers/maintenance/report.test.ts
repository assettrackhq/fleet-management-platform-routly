import { afterEach, describe, expect, it } from 'vitest';
import { vehicles } from '../../data';
import { fixtureUuid } from '../../fixtureUuid';
import { logbook } from '../../timeline';
import { plans, records } from './data';
import { maintenanceReportResponse } from './report';
import type { DemoRecord } from './types';

/**
 * The demo's maintenance report against the backend's
 * `generateMaintenanceReport`: plans and kilometres per vehicle, spend per
 * performer, kilometres per day from trips, one total per currency.
 */

const DAY = 86_400_000;
const from = new Date(Date.now() - 30 * DAY).toISOString();
const to = new Date().toISOString();
const run = (rowGroupBy: string) => maintenanceReportResponse({ rowGroupBy, from, to });
const dataRows = (rowGroupBy: string) =>
  run(rowGroupBy).rows.filter((row) => !row.id.startsWith('TOTAL:'));

const added: DemoRecord[] = [];
const spend = (vehicleId: string, currency: string, cost: string): DemoRecord => {
  const record: DemoRecord = {
    id: fixtureUuid(`mr_test_${added.length}`),
    vehicleId,
    planId: null,
    name: 'Test service',
    performedAt: new Date(Date.now() - DAY).toISOString(),
    odometerKm: null,
    engineHours: null,
    cost,
    currency,
    vendor: null,
    location: null,
    items: [],
    attachments: [],
    createdById: null,
  };
  records.push(record);
  added.push(record);
  return record;
};

afterEach(() => {
  for (const record of added.splice(0)) records.splice(records.indexOf(record), 1);
  for (const plan of plans) plan.isEnabled = true;
});

describe('maintenance report mock', () => {
  it('counts enabled plans only', () => {
    const plan = plans.find((p) => vehicles.find((v) => v.id === p.vehicleId)?.isActive);
    if (!plan) throw new Error('no plan on an active vehicle');
    const count = () => dataRows('VEHICLE').reduce((sum, row) => sum + (row.plans ?? 0), 0);
    const before = count();
    plan.isEnabled = false;
    expect(count()).toBe(before - 1);
  });

  it('gives performer rows spend only: no plans, no kilometres', () => {
    spend(vehicles[0].id, 'EUR', '100.00');
    const rows = dataRows('DRIVER');
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.plans).toBe(0);
      expect(row.overdue).toBe(0);
      expect(row.dueSoon).toBe(0);
      expect(row.distanceKm).toBe(0);
    }
  });

  it("takes a day's kilometres from that day's trips", () => {
    const rows = dataRows('DATE');
    const day = rows.find((row) => (row.distanceKm ?? 0) > 0);
    if (!day) throw new Error('no driven day in the period');
    const driven = logbook
      .filter((t) => t.startTime >= from && t.startTime <= to)
      .filter((t) => t.startTime.slice(0, 10) === day.id)
      .reduce((km, t) => km + t.distance, 0);
    expect(day.distanceKm).toBeCloseTo(driven, 6);
    expect(rows.map((row) => row.id)).toEqual(rows.map((row) => row.id).sort());
  });

  it('closes with one total per currency, non-money figures on the first', () => {
    spend(vehicles[0].id, 'EUR', '100.10');
    spend(vehicles[1].id, 'SEK', '200.20');
    spend(vehicles[1].id, 'SEK', '0.10');
    const totals = run('VEHICLE').rows.filter((row) => row.id.startsWith('TOTAL:'));
    const eur = totals.find((row) => row.id === 'TOTAL:EUR');
    const sek = totals.find((row) => row.id === 'TOTAL:SEK');
    expect(totals.map((row) => row.id)).toEqual(['TOTAL:EUR', 'TOTAL:SEK']);
    expect(sek?.costTotal).toBe(200.3);
    expect(sek?.records).toBe(2);
    expect(sek?.plans).toBeNull();
    expect(eur?.plans).toBeGreaterThan(0);
  });
});
