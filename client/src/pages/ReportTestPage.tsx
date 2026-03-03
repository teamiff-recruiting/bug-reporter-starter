import { FormEvent, useState } from 'react';
import { apiClient } from '../api/client';
import { useAuth } from '../auth/AuthContext';

export function ReportTestPage() {
  const { auth } = useAuth();
  const [countInput, setCountInput] = useState('5');
  const [personalCountInput, setPersonalCountInput] = useState('5');
  const [submitting, setSubmitting] = useState(false);
  const [personalSubmitting, setPersonalSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function clearMessages() {
    setSuccessMessage(null);
    setErrorMessage(null);
  }

  function parseCount(value: string): number | null {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) && parsed > 0 && parsed <= 100 ? parsed : null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    clearMessages();
    const count = parseCount(countInput);
    if (count === null) {
      setErrorMessage(
        countInput.trim() === '' || Number.parseInt(countInput, 10) <= 0
          ? 'Please enter a positive number of test reports to generate.'
          : 'For safety, you can generate up to 100 test reports at once.',
      );
      return;
    }

    try {
      setSubmitting(true);
      const created = await apiClient.createTestReports(count);
      setSuccessMessage(
        `Successfully generated ${created.length} random test report${created.length === 1 ? '' : 's'}. ` +
          'View them in All Reports and Statistics.',
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to generate test reports. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePersonalSubmit(e: FormEvent) {
    e.preventDefault();
    clearMessages();
    const count = parseCount(personalCountInput);
    if (count === null) {
      setErrorMessage(
        personalCountInput.trim() === '' || Number.parseInt(personalCountInput, 10) <= 0
          ? 'Please enter a positive number (1–100).'
          : 'Maximum 100 reports at once.',
      );
      return;
    }
    if (!auth?.email) {
      setErrorMessage('You must be logged in to generate personal test reports.');
      return;
    }

    try {
      setPersonalSubmitting(true);
      const created = await apiClient.createTestReports(count, {
        contactEmail: auth.email,
        contactName: 'Admin',
      });
      setSuccessMessage(
        `Generated ${created.length} test report${created.length === 1 ? '' : 's'} for ${auth.email}. ` +
          'View them in My Reports.',
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to generate test reports. Please try again.',
      );
    } finally {
      setPersonalSubmitting(false);
    }
  }

  const isAdmin = auth?.status === 'admin';

  return (
    <div className="card p-6 md:p-8 max-w-2xl">
      <header className="mb-6 space-y-2">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Report Test Generator
        </h1>
        {isAdmin ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tool to seed the system with test bug reports (no file attachments).
            Use <strong>General test</strong> for All Reports and stats; use <strong>Personal test</strong> to
            fill My Reports with your logged-in email.
          </p>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Create test bug reports that use your logged-in email so you can quickly see examples in
            <strong> My Reports</strong>.
          </p>
        )}
      </header>

      {errorMessage && (
        <div className="alert-danger mb-4" role="alert">
          {errorMessage}
        </div>
      )}

      {successMessage && (
        <div className="alert-success mb-4" role="status">
          {successMessage}
        </div>
      )}

      {/* General test – random, mainly for All Reports (admin only) */}
      {isAdmin && (
        <section className="mb-8" aria-labelledby="general-test-heading">
          <h2 id="general-test-heading" className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1">
            General test (random)
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
            Creates reports with random names and emails. Use this mainly for <strong>All Reports</strong>:
            filters, pagination, and Statistics.
          </p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label htmlFor="test-count" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Number of test reports
                </label>
                <input
                  id="test-count"
                  type="number"
                  min={1}
                  max={100}
                  value={countInput}
                  onChange={(e) => setCountInput(e.target.value)}
                  className="input mt-1 w-full"
                  placeholder="e.g. 10"
                />
              </div>
              <button type="submit" disabled={submitting} className="btn-primary whitespace-nowrap min-w-[11.5rem]">
                {submitting ? 'Generating…' : 'Generate tests'}
              </button>
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Recommended: 5–30 reports for filters and statistics.
            </p>
          </form>
        </section>
      )}

      {/* Personal test – with logged-in email, for My Reports */}
      <section aria-labelledby="personal-test-heading">
        <h2 id="personal-test-heading" className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1">
          Personal test (My Reports)
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
          Creates reports with your logged-in email (<strong>{auth?.email ?? '—'}</strong>) so they
          appear in <strong>My Reports</strong>.
        </p>
        <form onSubmit={handlePersonalSubmit} className="space-y-4">
          <div className="flex items-end gap-3">
            <div className="flex-1">
              <label htmlFor="personal-test-count" className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Number of test reports
              </label>
              <input
                id="personal-test-count"
                type="number"
                min={1}
                max={100}
                value={personalCountInput}
                onChange={(e) => setPersonalCountInput(e.target.value)}
                className="input mt-1 w-full"
                placeholder="e.g. 5"
              />
            </div>
            <button type="submit" disabled={personalSubmitting || !auth?.email} className="btn-primary whitespace-nowrap min-w-[11.5rem]">
              {personalSubmitting ? 'Generating…' : 'Generate my reports'}
            </button>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Recommended: 5–30 reports for fast mock data.
          </p>
        </form>
      </section>
    </div>
  );
}

