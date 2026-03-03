import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import type { PieLabelRenderProps } from 'recharts';
import { useSearchParams } from 'react-router-dom';
import { apiClient } from '../api/client';
import type { Report } from '../types/Report';
import {
  computeKPIs,
  computeStatusBreakdown,
  computeTrend,
  computeIssueTypeBreakdown,
} from '../utils/stats';

const TOOLTIP_CONTENT_STYLE = {
  backgroundColor: '#1e293b',
  border: '1px solid #475569',
  borderRadius: '8px',
  fontSize: '12px',
  color: '#f1f5f9',
} as const;

const TOOLTIP_LABEL_STYLE = {
  color: '#94a3b8',
  fontWeight: 600,
  marginBottom: 4,
} as const;

const TOOLTIP_ITEM_STYLE = { color: '#e2e8f0' } as const;
const TOOLTIP_CURSOR_FILL = { fill: 'rgba(148,163,184,0.08)' } as const;
const AXIS_TICK = { fill: '#94a3b8', fontSize: 11 } as const;
const GRID_COLOR = '#334155';

const TREND_DAYS_OPTIONS = [7, 14, 30] as const;
type TrendDays = (typeof TREND_DAYS_OPTIONS)[number];

function formatApprovalTime(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours)) return '—';
  if (hours < 1 / 60) return '< 1m';
  if (hours < 1) return `${Math.round(hours * 60)}m`;
  if (hours < 24) return `${hours.toFixed(1)}h`;
  return `${(hours / 24).toFixed(1)}d`;
}

interface KPICardProps {
  label: string;
  value: string;
  description: string;
  colorClass: string;
  icon: React.ReactNode;
  loading?: boolean;
}

function KPICard({ label, value, description, colorClass, icon, loading }: KPICardProps) {
  if (loading) {
    return (
      <div className="card p-5 animate-pulse" aria-hidden="true">
        <div className="flex items-center justify-between mb-3">
          <div className="h-3 w-24 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="h-9 w-9 rounded-lg bg-slate-200 dark:bg-slate-700" />
        </div>
        <div className="h-8 w-16 rounded bg-slate-200 dark:bg-slate-700" />
        <div className="mt-2 h-3 w-32 rounded bg-slate-100 dark:bg-slate-800" />
      </div>
    );
  }

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </span>
        <span
          aria-hidden="true"
          className={`flex h-9 w-9 items-center justify-center rounded-lg text-white ${colorClass}`}
        >
          {icon}
        </span>
      </div>
      <p className="text-3xl font-bold tabular-nums text-slate-900 dark:text-slate-50">{value}</p>
      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{description}</p>
    </div>
  );
}

function ChartSkeleton({ height = 260 }: { height?: number }) {
  return (
    <div className="card p-5 animate-pulse" aria-hidden="true">
      <div className="mb-4 h-4 w-36 rounded bg-slate-200 dark:bg-slate-700" />
      <div className="rounded-lg bg-slate-100 dark:bg-slate-700/50" style={{ height }} />
      <div className="mt-3 h-3 w-3/4 rounded bg-slate-100 dark:bg-slate-800" />
    </div>
  );
}

function ChartCard({
  title,
  summary,
  children,
}: {
  title: string;
  summary: string;
  children: React.ReactNode;
}) {
  return (
    <div className="card p-5 flex flex-col gap-4">
      <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</h2>
      {children}
      <p className="text-xs text-slate-500 dark:text-slate-400">{summary}</p>
    </div>
  );
}

function IconTotal() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
}

function IconOpen() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
    </svg>
  );
}

function IconResolved() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z" />
    </svg>
  );
}

function renderPieLabel({
  cx,
  cy,
  midAngle,
  innerRadius,
  outerRadius,
  percent,
}: PieLabelRenderProps) {
  if (percent == null || percent < 0.05) return null;
  const RADIAN = Math.PI / 180;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.55;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);

  return (
    <text
      x={x}
      y={y}
      fill="#fff"
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={11}
      fontWeight={600}
    >
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
}

function DaysSelector({
  value,
  onChange,
}: {
  value: TrendDays;
  onChange: (d: TrendDays) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Trend time range"
      className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900"
    >
      {TREND_DAYS_OPTIONS.map((d) => (
        <button
          key={d}
          type="button"
          onClick={() => onChange(d)}
          aria-pressed={value === d}
          className={`rounded px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-1 ${
            value === d
              ? 'bg-indigo-500 text-white shadow-sm'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
          }`}
        >
          {d}d
        </button>
      ))}
    </div>
  );
}

export function StatsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const trendDays = useMemo<TrendDays>(() => {
    const param = searchParams.get('days');
    if (!param) return 14;
    const parsed = Number(param);
    return TREND_DAYS_OPTIONS.includes(parsed as TrendDays)
      ? (parsed as TrendDays)
      : 14;
  }, [searchParams]);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getReports();
      setReports(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load report data.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleTrendDaysChange = useCallback(
    (next: TrendDays) => {
      const nextParams = new URLSearchParams(searchParams);
      if (next === 14) {
        nextParams.delete('days');
      } else {
        nextParams.set('days', String(next));
      }
      setSearchParams(nextParams, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);
  const kpis = useMemo(() => computeKPIs(reports), [reports]);
  const statusData = useMemo(() => computeStatusBreakdown(reports), [reports]);
  const trendData = useMemo(() => computeTrend(reports, trendDays), [reports, trendDays]);
  const issueData = useMemo(() => computeIssueTypeBreakdown(reports), [reports]);

  const maxTrendCount = useMemo(
    () => Math.max(...trendData.map((d) => d.count), 1),
    [trendData],
  );

  const kpiCards = useMemo(
    (): KPICardProps[] => [
      {
        label: 'Total Reports',
        value: String(kpis.total),
        description: 'All time submissions',
        colorClass: 'bg-indigo-500',
        icon: <IconTotal />,
      },
      {
        label: 'Open',
        value: String(kpis.open),
        description: 'New + Approved, awaiting resolution',
        colorClass: 'bg-amber-500',
        icon: <IconOpen />,
      },
      {
        label: 'Resolved',
        value: String(kpis.resolved),
        description: 'Fully resolved reports',
        colorClass: 'bg-emerald-500',
        icon: <IconResolved />,
      },
      {
        label: 'Avg. Approval Time',
        value: formatApprovalTime(kpis.avgApprovalHours),
        description: 'Mean time from submission to approval',
        colorClass: 'bg-sky-500',
        icon: <IconClock />,
      },
    ],
    [kpis],
  );

  const trendSummary = useMemo(() => {
    const total = trendData.reduce((s, d) => s + d.count, 0);
    if (total === 0) {
      return `No reports submitted in the last ${trendDays} days. Submit new reports to start building this trend.`;
    }
    const peak = trendData.reduce(
      (m, d) => (d.count > m.count ? d : m),
      trendData[0],
    );
    return `${total} report${total !== 1 ? 's' : ''} in the last ${trendDays} days. Peak: ${peak?.date} (${peak?.count}).`;
  }, [trendData, trendDays]);

  const statusSummary = useMemo(() => {
    if (statusData.length === 0) return 'No reports to display.';
    return statusData.map((d) => `${d.name}: ${d.value}`).join(' · ');
  }, [statusData]);

  const issueTypeSummary = useMemo(() => {
    if (issueData.length === 0) return 'No issue types recorded.';
    const top = issueData[0];
    return `Most common: ${top.name} (${top.count}). ${issueData.length} type${issueData.length !== 1 ? 's' : ''} total.`;
  }, [issueData]);

  const isEmpty = !loading && !error && reports.length === 0;
  const hasData = !loading && !error && reports.length > 0;
  const hasTrendActivity = trendData.some((d) => d.count > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Statistics</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Overview of report activity and status distribution.
          </p>
        </div>
        {(hasData || loading) && (
          <DaysSelector value={trendDays} onChange={handleTrendDaysChange} />
        )}
      </div>
      {error && (
        <div className="alert-danger flex items-start justify-between gap-3" role="alert">
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchReports}
            className="shrink-0 underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded"
          >
            Retry
          </button>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((card) => (
          <KPICard key={card.label} {...card} loading={loading} />
        ))}
      </div>
      {isEmpty && (
        <div className="card-muted flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span
            aria-hidden="true"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800"
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
            </svg>
          </span>
          <div>
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No data yet</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Charts will appear once reports are submitted.
            </p>
          </div>
        </div>
      )}
      {loading && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <ChartSkeleton height={260} />
            <ChartSkeleton height={260} />
          </div>
          <ChartSkeleton height={220} />
        </>
      )}
      {hasData && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <ChartCard title="Status Breakdown" summary={statusSummary}>
              {statusData.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400 dark:text-slate-500">
                  No status data available.
                </p>
              ) : (
                <div aria-hidden="true">
                  <ResponsiveContainer width="100%" height={240}>
                    <PieChart>
                      <Pie
                        data={statusData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius="45%"
                        outerRadius="70%"
                        paddingAngle={3}
                        labelLine={false}
                        label={renderPieLabel}
                      >
                        {statusData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={TOOLTIP_CONTENT_STYLE}
                        labelStyle={TOOLTIP_LABEL_STYLE}
                        itemStyle={TOOLTIP_ITEM_STYLE}
                      />
                      <Legend
                        iconType="circle"
                        iconSize={8}
                        formatter={(value) => (
                          <span style={{ color: '#94a3b8', fontSize: 11 }}>{value}</span>
                        )}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </ChartCard>
            <ChartCard title="Issues by Type" summary={issueTypeSummary}>
              {issueData.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-400 dark:text-slate-500">
                  No issue type data available.
                </p>
              ) : (
                <div aria-hidden="true">
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart
                      data={issueData}
                      layout="vertical"
                      margin={{ left: 8, right: 16, top: 4, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={GRID_COLOR} horizontal={false} />
                      <XAxis
                        type="number"
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        allowDecimals={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        width={96}
                      />
                      <Tooltip
                        contentStyle={TOOLTIP_CONTENT_STYLE}
                        labelStyle={TOOLTIP_LABEL_STYLE}
                        itemStyle={TOOLTIP_ITEM_STYLE}
                        cursor={TOOLTIP_CURSOR_FILL}
                      />
                      <Bar dataKey="count" fill="#818cf8" radius={[0, 4, 4, 0]} maxBarSize={24} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </ChartCard>
          </div>
          <ChartCard
            title={`Reports Created — Last ${trendDays} Days`}
            summary={trendSummary}
          >
            {!hasTrendActivity ? (
              <p className="py-10 text-center text-sm text-slate-400 dark:text-slate-500">
                No reports in the last {trendDays} days. Submit new reports to see activity over time.
              </p>
            ) : (
              <div aria-hidden="true">
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart
                    data={trendData}
                    margin={{ left: 0, right: 16, top: 4, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={GRID_COLOR} />
                    <XAxis
                      dataKey="date"
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      tick={AXIS_TICK}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                      domain={[0, maxTrendCount + 1]}
                      width={28}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_CONTENT_STYLE}
                      labelStyle={TOOLTIP_LABEL_STYLE}
                      itemStyle={TOOLTIP_ITEM_STYLE}
                      cursor={{ stroke: '#475569', strokeWidth: 1 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="count"
                      stroke="#818cf8"
                      strokeWidth={2}
                      dot={{ fill: '#818cf8', r: 3, strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: '#818cf8', stroke: '#1e293b', strokeWidth: 2 }}
                      name="Reports"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </ChartCard>
        </>
      )}
    </div>
  );
}
