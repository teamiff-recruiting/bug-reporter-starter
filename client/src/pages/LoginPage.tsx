import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { loginSchema } from '../validation/login';
import { LOGIN_NOTICE_MESSAGES } from '../validation/notice';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { loginWithEmail } = useAuth();

  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const noticeKey = searchParams.get('notice');
  const noticeMessage = noticeKey ? LOGIN_NOTICE_MESSAGES[noticeKey] ?? null : null;

  useEffect(() => {
    if (noticeKey) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [noticeKey]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setFieldError(null);

    const parsed = loginSchema.safeParse({ email: email.trim() });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0].message);
      return;
    }

    setSubmitting(true);
    try {
      const result = await loginWithEmail(parsed.data.email);

      if (result.status === 'blacklisted') {
        setSubmitError(result.reason ?? 'Your account has been blacklisted.');
        return;
      }

      navigate('/report');
    } catch {
      setSubmitError('Unable to reach the server. Please try again later.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="app-shell flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="card p-6 md:p-8">
          <div className="flex flex-col items-center gap-3 mb-7">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-500/10 text-4xl md:text-5xl">
              🐛
            </div>
            <span className="text-xs font-semibold tracking-[0.16em] uppercase text-slate-500 dark:text-slate-400">
              Bug Reporter
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-slate-100 text-center leading-tight mb-2">
            First, enter your email
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-center text-sm mb-8 leading-relaxed">
            We suggest using the email address<br />you use at work.
          </p>
          {noticeMessage && <div className="alert-danger mb-4">{noticeMessage}</div>}
          {submitError && <div className="alert-danger mb-4">{submitError}</div>}
          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label htmlFor="email" className="sr-only">
                Work email
              </label>
              <input
                id="email"
                type="email"
                placeholder="name@work-email.com"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldError(null);
                }}
                disabled={submitting}
                aria-invalid={fieldError ? 'true' : undefined}
                aria-describedby={fieldError ? 'email-error' : undefined}
                className={`input text-base ${fieldError ? 'input-error' : ''}`}
              />
              {fieldError && (
                <p id="email-error" className="mt-1.5 text-sm text-red-600 dark:text-red-400">
                  {fieldError}
                </p>
              )}
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full mt-1 text-base">
              {submitting ? 'Checking…' : 'Continue'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-400 dark:text-slate-500 mt-6">
          Bug Reporter &copy; {new Date().getFullYear()}
        </p>
      </div>
    </div>
  );
}
