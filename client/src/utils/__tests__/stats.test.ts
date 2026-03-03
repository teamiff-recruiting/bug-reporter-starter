import { describe, it, expect } from 'vitest';
import type { Report } from '../../types/Report';
import { computeKPIs, computeStatusBreakdown, computeTrend } from '../stats';

function makeReport(overrides: Partial<Report> = {}): Report {
  return {
    id: overrides.id ?? 'r1',
    issueType: overrides.issueType ?? 'Bug',
    description: overrides.description ?? 'Example',
    contactName: overrides.contactName ?? 'Tester',
    contactEmail: overrides.contactEmail ?? 'tester@example.com',
    status: overrides.status ?? 'NEW',
    createdAt: overrides.createdAt ?? Date.now(),
    approvedAt: overrides.approvedAt,
    attachmentUrl: overrides.attachmentUrl ?? '',
  };
}

describe('computeKPIs', () => {
  it('returns zero values for empty list', () => {
    const result = computeKPIs([]);

    expect(result).toEqual({
      total: 0,
      open: 0,
      resolved: 0,
      avgApprovalHours: null,
    });
  });

  it('treats open as NEW + APPROVED and counts resolved correctly', () => {
    const base = Date.now();
    const reports: Report[] = [
      makeReport({ id: 'n1', status: 'NEW', createdAt: base }),
      makeReport({
        id: 'a1',
        status: 'APPROVED',
        createdAt: base,
        approvedAt: base + 2 * 60 * 60 * 1000,
      }),
      makeReport({
        id: 'r1',
        status: 'RESOLVED',
        createdAt: base,
        approvedAt: base + 4 * 60 * 60 * 1000,
      }),
    ];

    const result = computeKPIs(reports);

    expect(result.total).toBe(3);
    expect(result.open).toBe(2); // NEW + APPROVED
    expect(result.resolved).toBe(1);
  });

  it('computes average approval time only from reports with approvedAt set', () => {
    const base = Date.now();

    const reports: Report[] = [
      // 2 hours to approve
      makeReport({
        id: 'a1',
        status: 'APPROVED',
        createdAt: base,
        approvedAt: base + 2 * 60 * 60 * 1000,
      }),
      // 4 hours to approve
      makeReport({
        id: 'r1',
        status: 'RESOLVED',
        createdAt: base,
        approvedAt: base + 4 * 60 * 60 * 1000,
      }),
      // Missing approvedAt — should not affect the average
      makeReport({
        id: 'n1',
        status: 'APPROVED',
        createdAt: base,
        approvedAt: undefined,
      }),
    ];

    const result = computeKPIs(reports);

    // (2h + 4h) / 2 = 3h
    expect(result.avgApprovalHours).toBeCloseTo(3);
  });
});

describe('computeStatusBreakdown', () => {
  it('returns empty array for empty list', () => {
    const result = computeStatusBreakdown([]);
    expect(result).toEqual([]);
  });

  it('returns counts for each non-zero status', () => {
    const base = Date.now();
    const reports: Report[] = [
      makeReport({ id: 'n1', status: 'NEW', createdAt: base }),
      makeReport({ id: 'n2', status: 'NEW', createdAt: base }),
      makeReport({ id: 'a1', status: 'APPROVED', createdAt: base }),
      makeReport({ id: 'r1', status: 'RESOLVED', createdAt: base }),
      makeReport({ id: 'r2', status: 'RESOLVED', createdAt: base }),
    ];

    const result = computeStatusBreakdown(reports);

    const byName = Object.fromEntries(result.map((d) => [d.name, d.value]));

    expect(byName.New).toBe(2);
    expect(byName.Approved).toBe(1);
    expect(byName.Resolved).toBe(2);
  });
});

describe('computeTrend', () => {
  it('returns the requested number of days even when there are no reports', () => {
    const days = 7;
    const result = computeTrend([], days);

    expect(result).toHaveLength(days);
    expect(result.every((d) => d.count === 0)).toBe(true);
  });

  it('only counts reports within the sliding window of days', () => {
    const days = 14;
    const now = Date.now();
    const oneDayMs = 86_400_000;

    const inWindowCreatedAt = now - 3 * oneDayMs;
    const outOfWindowCreatedAt = now - 20 * oneDayMs;

    const reports: Report[] = [
      makeReport({ id: 'in-1', createdAt: inWindowCreatedAt }),
      makeReport({ id: 'in-2', createdAt: inWindowCreatedAt }),
      makeReport({ id: 'old', createdAt: outOfWindowCreatedAt }),
    ];

    const trend = computeTrend(reports, days);

    expect(trend).toHaveLength(days);

    const totalCount = trend.reduce((sum, d) => sum + d.count, 0);
    expect(totalCount).toBe(2);
  });
}
);

