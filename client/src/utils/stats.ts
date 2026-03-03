import type { Report } from '../types/Report';

export interface KPIMetrics {
  total: number;
  open: number;
  resolved: number;
  avgApprovalHours: number | null;
}

export interface StatusDataPoint {
  name: string;
  value: number;
  color: string;
}

export interface TrendDataPoint {
  date: string;
  count: number;
}

export interface IssueTypeDataPoint {
  name: string;
  count: number;
}

function toLocalMidnight(ts: number): Date {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function computeKPIs(reports: Report[]): KPIMetrics {
  const total = reports.length;
  const open = reports.filter((r) => r.status === 'NEW' || r.status === 'APPROVED').length;
  const resolved = reports.filter((r) => r.status === 'RESOLVED').length;

  const approvedReports = reports.filter((r) => r.approvedAt != null);
  let avgApprovalHours: number | null = null;

  if (approvedReports.length > 0) {
    const totalMs = approvedReports.reduce((sum, r) => {
      const diff = (r.approvedAt as number) - r.createdAt;
      return sum + (diff > 0 ? diff : 0);
    }, 0);
    const raw = totalMs / approvedReports.length / (1000 * 60 * 60);
    avgApprovalHours = Number.isFinite(raw) ? raw : null;
  }

  return { total, open, resolved, avgApprovalHours };
}

export function computeStatusBreakdown(reports: Report[]): StatusDataPoint[] {
  const counts: Record<string, number> = { NEW: 0, APPROVED: 0, RESOLVED: 0 };
  for (const r of reports) {
    if (r.status in counts) counts[r.status]++;
  }
  return [
    { name: 'New', value: counts.NEW, color: '#94a3b8' },
    { name: 'Approved', value: counts.APPROVED, color: '#34d399' },
    { name: 'Resolved', value: counts.RESOLVED, color: '#38bdf8' },
  ].filter((d) => d.value > 0);
}

export function computeTrend(reports: Report[], days = 14): TrendDataPoint[] {
  const todayMidnight = toLocalMidnight(Date.now());
  const result: TrendDataPoint[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(todayMidnight.getTime() - i * 86_400_000);
    result.push({
      date: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      count: 0,
    });
  }

  const labelMap = new Map<string, TrendDataPoint>();
  for (const dp of result) labelMap.set(dp.date, dp);

  const cutoffMs = todayMidnight.getTime() - (days - 1) * 86_400_000;

  for (const r of reports) {
    if (r.createdAt < cutoffMs) continue;
    const dayLabel = toLocalMidnight(r.createdAt).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    const entry = labelMap.get(dayLabel);
    if (entry) entry.count++;
  }

  return result;
}

export function computeIssueTypeBreakdown(reports: Report[]): IssueTypeDataPoint[] {
  const counts: Record<string, number> = {};
  for (const r of reports) {
    counts[r.issueType] = (counts[r.issueType] ?? 0) + 1;
  }
  return Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}
