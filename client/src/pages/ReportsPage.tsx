import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { apiClient } from '../api/client';
import type { Report } from '../types/Report';
import { useAuth } from '../auth/AuthContext';
import { formatDate } from '../utils/format';

const PAGE_SIZE = 10;

function escapeCsvField(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function downloadReportsCSV(reports: Report[]) {
  const headers = ['Issue Type', 'Description', 'Reporter Name', 'Reporter Email', 'Status', 'Created', 'Approved', 'Attachment URL'];
  const rows = reports.map((r) => [
    r.issueType,
    r.description,
    r.contactName,
    r.contactEmail,
    r.status,
    new Date(r.createdAt).toLocaleString(),
    r.approvedAt ? new Date(r.approvedAt).toLocaleString() : '',
    r.attachmentUrl ? apiClient.resolveAttachmentUrl(r.attachmentUrl) : '',
  ]);

  const csv = [headers, ...rows]
    .map((row) => row.map(escapeCsvField).join(','))
    .join('\r\n');

  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `bug-reports-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}


function ReportActions({
  report,
  busy,
  onAction,
  compact = false,
}: {
  report: Report;
  busy: boolean;
  onAction: (id: string, action: 'approve' | 'resolve' | 'reopen') => void;
  compact?: boolean;
}) {
  if (busy) {
    return <span className="text-xs text-slate-500 dark:text-slate-400 italic">Updating…</span>;
  }

  return (
    <div className={`inline-flex flex-wrap items-center gap-2 ${compact ? '' : 'justify-center'}`}>
      <button
        type="button"
        disabled={report.status !== 'NEW'}
        onClick={(e) => { e.stopPropagation(); onAction(report.id, 'approve'); }}
        aria-label={`Approve report from ${report.contactEmail}`}
        className="btn-primary btn-sm min-h-[36px] disabled:opacity-40"
      >
        Approve
      </button>
      <button
        type="button"
        disabled={report.status === 'RESOLVED'}
        onClick={(e) => { e.stopPropagation(); onAction(report.id, 'resolve'); }}
        aria-label={`Resolve report from ${report.contactEmail}`}
        className="btn-secondary btn-sm min-h-[36px] disabled:opacity-40"
      >
        Resolve
      </button>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onAction(report.id, 'reopen'); }}
        aria-label={`Reopen report from ${report.contactEmail}`}
        className="btn-ghost btn-sm min-h-[36px] text-indigo-600 hover:text-indigo-700 dark:text-indigo-300 dark:hover:text-indigo-200"
      >
        Reopen
      </button>
    </div>
  );
}


function ReportCard({
  report,
  busy,
  onAction,
  onClick,
}: {
  report: Report;
  busy: boolean;
  onAction: (id: string, action: 'approve' | 'resolve' | 'reopen') => void;
  onClick: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onClick()}
      className="card p-4 cursor-pointer transition-colors hover:border-indigo-300 dark:hover:border-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <p className="font-semibold text-sm text-slate-900 dark:text-slate-50 truncate">
            {report.issueType}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
            {report.description}
          </p>
        </div>
        <span className="badge-status shrink-0 mt-0.5" data-status={report.status}>
          {report.status}
        </span>
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mb-3">
        <span className="font-medium text-slate-700 dark:text-slate-300">
          {report.contactName}
        </span>
        <span className="truncate">{report.contactEmail}</span>
        <span>Created: {formatDate(report.createdAt)}</span>
        {report.approvedAt && <span>Approved: {formatDate(report.approvedAt)}</span>}
        {report.attachmentUrl && (
          <a
            href={apiClient.resolveAttachmentUrl(report.attachmentUrl)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-300 dark:hover:text-indigo-200"
          >
            View attachment
          </a>
        )}
      </div>

      <div onClick={(e) => e.stopPropagation()}>
        <ReportActions report={report} busy={busy} onAction={onAction} compact />
      </div>
    </div>
  );
}

function TableRowSkeleton() {
  return (
    <tr className="table-row animate-pulse" aria-hidden="true">
      <td>
        <div className="h-4 w-24 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="mt-2 h-3 w-40 rounded bg-slate-100 dark:bg-slate-900" />
      </td>
      <td>
        <div className="h-4 w-28 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="mt-2 h-3 w-36 rounded bg-slate-100 dark:bg-slate-900" />
      </td>
      <td><div className="h-5 w-16 rounded-full bg-slate-200 dark:bg-slate-800" /></td>
      <td>
        <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="mt-2 h-3 w-24 rounded bg-slate-100 dark:bg-slate-900" />
      </td>
      <td><div className="h-3 w-14 rounded bg-slate-200 dark:bg-slate-800" /></td>
      <td className="text-center">
        <div className="mx-auto h-7 w-32 rounded bg-slate-200 dark:bg-slate-800" />
      </td>
    </tr>
  );
}

function CardSkeleton() {
  return (
    <div className="card p-4 animate-pulse" aria-hidden="true">
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="space-y-2 flex-1 min-w-0">
          <div className="h-4 w-32 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3 w-full rounded bg-slate-100 dark:bg-slate-900" />
        </div>
        <div className="h-5 w-16 rounded-full bg-slate-200 dark:bg-slate-800 shrink-0" />
      </div>
      <div className="h-3 w-3/4 rounded bg-slate-100 dark:bg-slate-900 mb-3" />
      <div className="h-8 w-40 rounded bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}


function EmptyState() {
  return (
    <div className="card-muted flex flex-col items-center gap-3 px-6 py-10 text-center">
      <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300">
        <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h8m-8 4h4m-4 4h8M5 5h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2z" />
        </svg>
      </span>
      <div>
        <p className="text-sm font-medium text-slate-900 dark:text-slate-50">No reports yet</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Once users submit bug reports, they&apos;ll appear here for triage.
        </p>
      </div>
    </div>
  );
}


export function ReportsPage() {
  const navigate = useNavigate();
  const { id: selectedId } = useParams<{ id: string }>();
  const { auth } = useAuth();
  const isAdmin = auth?.status === 'admin';

  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [rowLoading, setRowLoading] = useState<Record<string, boolean>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const successTimeoutRef = useRef<number | null>(null);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiClient.getReports();
      setReports(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  const showSuccess = useCallback((message: string) => {
    setActionSuccess(message);
    if (successTimeoutRef.current !== null) {
      window.clearTimeout(successTimeoutRef.current);
    }
    successTimeoutRef.current = window.setTimeout(() => {
      setActionSuccess(null);
      successTimeoutRef.current = null;
    }, 2500);
  }, []);

  useEffect(() => {
    return () => {
      if (successTimeoutRef.current !== null) {
        window.clearTimeout(successTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const totalPages = Math.max(1, Math.ceil(reports.length / PAGE_SIZE));

  useEffect(() => {
    setCurrentPage((prev) => Math.min(prev, totalPages));
  }, [totalPages]);

  const paginatedReports = reports.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const handleAction = useCallback(
    async (id: string, action: 'approve' | 'resolve' | 'reopen') => {
      setRowLoading((prev) => ({ ...prev, [id]: true }));
      try {
        let updated: Report;
        switch (action) {
          case 'approve':
            updated = await apiClient.approveReport(id);
            showSuccess('Report approved.');
            break;
          case 'resolve':
            updated = await apiClient.resolveReport(id);
            showSuccess('Report marked as resolved.');
            break;
          case 'reopen':
            updated = await apiClient.reopenReport(id);
            showSuccess('Report reopened.');
            break;
        }
        setReports((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      } catch (err) {
        setError(err instanceof Error ? err.message : `Failed to ${action} report.`);
      } finally {
        setRowLoading((prev) => {
          const next = { ...prev };
          delete next[id];
          return next;
        });
      }
    },
    [setRowLoading, setReports, setError, showSuccess],
  );

  const hasReports = reports.length > 0;
  const selectedReport = selectedId
    ? reports.find((r) => r.id === selectedId) ?? null
    : null;

  return (
    <div className="card p-4 md:p-8">
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Reports</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review incoming bug reports and update their status.
          </p>
        </div>
        {!loading && hasReports && (
          <div className="flex flex-col items-start md:items-end gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => downloadReportsCSV(reports)}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-indigo-500 active:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:bg-indigo-500 dark:hover:bg-indigo-400"
              aria-label="Download all reports as CSV"
            >
              <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3" />
              </svg>
              Download Report 
            </button>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {reports.length} total report{reports.length !== 1 ? 's' : ''}
            </p>
          </div>
        )}
      </div>
      {actionSuccess && (
        <div className="alert-success mb-4" role="status" aria-live="polite">
          {actionSuccess}
        </div>
      )}
      {error && (
        <div className="alert-danger mb-4 flex items-start justify-between gap-3" role="alert">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => { setError(null); fetchReports(); }}
            className="shrink-0 underline underline-offset-2 hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 rounded"
          >
            Retry
          </button>
        </div>
      )}
      <div className="hidden lg:block overflow-x-auto rounded-lg border border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/40">
        <table className="table-shell min-w-full">
          <caption className="sr-only">Bug reports list</caption>
          <thead>
            <tr>
              <th scope="col" className="w-[18%]">Issue</th>
              <th scope="col" className="w-[16%]">Reporter</th>
              <th scope="col" className="w-[11%]">Status</th>
              <th scope="col" className="w-[22%]">Created / Approved</th>
              <th scope="col" className="w-[11%]">Attachment</th>
              <th scope="col" className="w-[22%] text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && Array.from({ length: PAGE_SIZE }).map((_, idx) => (
              <TableRowSkeleton key={idx} />
            ))}

            {!loading && hasReports && paginatedReports.map((report) => (
              <tr
                key={report.id}
                className="table-row cursor-pointer"
                onClick={() => navigate(`/reports/${report.id}`)}
              >
                <td>
                  <div className="font-medium text-slate-900 dark:text-slate-50">{report.issueType}</div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{report.description}</p>
                </td>
                <td>
                  <div className="text-sm text-slate-900 dark:text-slate-50">{report.contactName}</div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 break-all">{report.contactEmail}</p>
                </td>
                <td>
                  <span className="badge-status" data-status={report.status}>{report.status}</span>
                </td>
                <td>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    <span className="font-medium">Created:</span> {formatDate(report.createdAt)}
                  </div>
                  {report.approvedAt ? (
                    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium">Approved:</span> {formatDate(report.approvedAt)}
                    </div>
                  ) : (
                    <div className="mt-1 text-xs text-slate-400 dark:text-slate-600">—</div>
                  )}
                </td>
                <td>
                  {report.attachmentUrl ? (
                    <a
                      href={apiClient.resolveAttachmentUrl(report.attachmentUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="btn-ghost btn-sm px-2 py-1 text-xs text-indigo-600 hover:text-indigo-700 dark:text-indigo-300 dark:hover:text-indigo-200"
                    >
                      View
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400 dark:text-slate-600">None</span>
                  )}
                </td>
                <td className="text-center">
                  <ReportActions
                    report={report}
                    busy={!!rowLoading[report.id]}
                    onAction={handleAction}
                  />
                </td>
              </tr>
            ))}

            {!loading && !hasReports && (
              <tr className="table-row">
                <td colSpan={6} className="py-6">
                  <EmptyState />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="lg:hidden space-y-3">
        {loading && Array.from({ length: 4 }).map((_, idx) => <CardSkeleton key={idx} />)}

        {!loading && hasReports && paginatedReports.map((report) => (
          <ReportCard
            key={report.id}
            report={report}
            busy={!!rowLoading[report.id]}
            onAction={handleAction}
            onClick={() => navigate(`/reports/${report.id}`)}
          />
        ))}

        {!loading && !hasReports && <EmptyState />}
      </div>
      {!loading && hasReports && totalPages > 1 && (
        <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between text-xs md:text-sm">
          <span className="text-slate-500 dark:text-slate-400">
            Showing {(currentPage - 1) * PAGE_SIZE + 1}–
            {Math.min(currentPage * PAGE_SIZE, reports.length)} of {reports.length} reports
          </span>
          <div className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-1 py-0.5 dark:border-slate-700 dark:bg-slate-900">
            {Array.from({ length: totalPages }).map((_, index) => {
              const page = index + 1;
              const isActive = page === currentPage;
              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`min-w-[2rem] min-h-[36px] rounded px-2 py-1 text-xs md:text-sm transition-colors ${
                    isActive
                      ? 'bg-indigo-500 text-white shadow-sm dark:bg-indigo-400'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                  aria-label={`Go to page ${page}`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {page}
                </button>
              );
            })}
          </div>
        </div>
      )}
      {selectedId && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/60 px-4">
          <button
            type="button"
            aria-label="Close details"
            className="absolute inset-0 w-full h-full cursor-default"
            onClick={() => navigate('/reports')}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="report-details-title"
            className="relative z-50 w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 max-h-[90dvh] flex flex-col"
          >
            <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div>
                <h2
                  id="report-details-title"
                  className="text-lg font-semibold text-slate-900 dark:text-slate-50"
                >
                  Report details
                </h2>
                {selectedReport && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Submitted by {selectedReport.contactName} ({selectedReport.contactEmail})
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => navigate('/reports')}
                className="btn-ghost h-8 w-8 rounded-full p-0 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 shrink-0"
                aria-label="Close"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="overflow-y-auto px-6 py-4 flex-1">
              {loading && !selectedReport && (
                <p className="text-sm text-slate-500 dark:text-slate-400">Loading…</p>
              )}

              {!loading && !selectedReport && (
                <p className="text-sm text-red-600 dark:text-red-400">Report not found.</p>
              )}

              {selectedReport && (
                <div className="space-y-4 text-sm">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Issue type
                    </h3>
                    <p className="mt-1 text-slate-900 dark:text-slate-50">{selectedReport.issueType}</p>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Description
                    </h3>
                    <p className="mt-1 whitespace-pre-wrap text-slate-800 dark:text-slate-100">
                      {selectedReport.description}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Reporter
                      </h3>
                      <p className="mt-1 text-slate-900 dark:text-slate-50">{selectedReport.contactName}</p>
                      <a
                        href={`mailto:${selectedReport.contactEmail}`}
                        className="mt-0.5 block text-xs text-indigo-600 hover:text-indigo-700 dark:text-indigo-300 dark:hover:text-indigo-200 break-all"
                      >
                        {selectedReport.contactEmail}
                      </a>
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Status
                      </h3>
                      <span className="mt-1 badge-status" data-status={selectedReport.status}>
                        {selectedReport.status}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Created
                      </h3>
                      <p className="mt-1 text-slate-900 dark:text-slate-50">
                        {formatDate(selectedReport.createdAt)}
                      </p>
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        Approved
                      </h3>
                      <p className="mt-1 text-slate-900 dark:text-slate-50">
                        {selectedReport.approvedAt ? formatDate(selectedReport.approvedAt) : '—'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Attachment
                    </h3>
                    {selectedReport.attachmentUrl ? (
                      <a
                        href={apiClient.resolveAttachmentUrl(selectedReport.attachmentUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex text-xs text-indigo-600 hover:text-indigo-700 dark:text-indigo-300 dark:hover:text-indigo-200"
                      >
                        View attachment
                      </a>
                    ) : (
                      <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">None</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {isAdmin && selectedReport && (
              <div className="flex flex-wrap items-center justify-end gap-2 px-6 py-4 border-t border-slate-100 dark:border-slate-800 shrink-0">
                <button
                  type="button"
                  disabled={selectedReport.status !== 'NEW'}
                  onClick={() => handleAction(selectedReport.id, 'approve')}
                  className="btn-primary btn-sm min-h-[36px] disabled:opacity-40"
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={selectedReport.status === 'RESOLVED'}
                  onClick={() => handleAction(selectedReport.id, 'resolve')}
                  className="btn-secondary btn-sm min-h-[36px] disabled:opacity-40"
                >
                  Resolve
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
