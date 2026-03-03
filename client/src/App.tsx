import { useRef, useEffect, useState } from 'react';
import { Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import { LoginPage } from './pages/LoginPage';
import { ReportPage } from './pages/ReportPage';
import { ReportsPage } from './pages/ReportsPage';
import { MyReportsPage } from './pages/MyReportsPage';
import { StatsPage } from './pages/StatsPage';
import { ReportTestPage } from './pages/ReportTestPage.tsx';
import { useAuth } from './auth/AuthContext';

const THEME_STORAGE_KEY = 'bug_reporter_dark';

function readDarkMode(): boolean {
  try {
    return localStorage.getItem(THEME_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function useTheme() {
  const [dark, setDark] = useState(readDarkMode);
  useEffect(() => {
    if (dark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, String(dark));
    } catch {}
  }, [dark]);
  return { dark, setDark, toggleDark: () => setDark((d) => !d) };
}

/** Redirects unauthenticated users to login. Any role passes through. */
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { auth } = useAuth();
  if (!auth) return <Navigate to="/login?notice=login-required" replace />;
  return <>{children}</>;
}

/** Redirects unauthenticated users to login; non-admins to the report form. */
function ProtectedAdminRoute({ children }: { children: React.ReactNode }) {
  const { auth } = useAuth();

  if (!auth) {
    return <Navigate to="/login?notice=login-required" replace />;
  }

  if (auth.status !== 'admin') {
    return <Navigate to="/report?notice=admin-only" replace />;
  }

  return <>{children}</>;
}

const iconClass = 'w-5 h-5 shrink-0 flex-shrink-0';

function IconReportBug() {
  return (
    <svg className={iconClass} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 12h16" />
    </svg>
  );
}

function IconReportsList() {
  return (
    <svg className={iconClass} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
      />
    </svg>
  );
}

function IconStats() {
  return (
    <svg className={iconClass} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z"
      />
    </svg>
  );
}

function IconMyReports() {
  return (
    <svg className={iconClass} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5zm6-10.125a1.875 1.875 0 11-3.75 0 1.875 1.875 0 013.75 0zm1.294 6.336a6.721 6.721 0 01-3.17.789 6.721 6.721 0 01-3.168-.789 3.376 3.376 0 016.338 0z"
      />
    </svg>
  );
}

function IconReportTest() {
  return (
    <svg className={iconClass} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 3v4.5M15 3v4.5M5 11h14M7 21h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v12a2 2 0 002 2z"
      />
      <path strokeLinecap="round" strokeLinejoin="round" d="M10 15l1.5 1.5L14 14" />
    </svg>
  );
}

type SidebarVariant = 'desktop' | 'mobile';

function AppSidebar({
  variant,
  open,
  onClose,
  isAdmin,
}: {
  variant: SidebarVariant;
  open: boolean;
  onClose: () => void;
  isAdmin: boolean;
}) {
  const isMobile = variant === 'mobile';

  const containerBase = isMobile
    ? 'fixed inset-y-0 left-0 z-40 w-72 transform transition-transform duration-200 md:hidden'
    : 'hidden md:flex md:w-64 md:shrink-0';

  const translateClass = isMobile ? (open ? 'translate-x-0' : '-translate-x-full') : '';

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    [
      'btn-ghost w-full justify-start h-11 text-sm font-medium',
      isActive
        ? 'bg-indigo-500 text-white hover:bg-indigo-500 hover:text-white dark:bg-indigo-500 dark:text-white'
        : '',
    ].join(' ');

  return (
    <>
      {isMobile && (
        <div
          className={`fixed inset-0 z-30 bg-slate-950/60 transition-opacity ${
            open ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          aria-hidden="true"
          onClick={onClose}
        />
      )}
      <aside className={`${containerBase} ${translateClass}`}>
        <div className="app-sidebar h-full px-4 py-4">
          <div className="flex h-full flex-col">
            {isMobile && (
              <div className="mb-4 flex items-center justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-ghost h-9 w-9 rounded-full p-0 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  aria-label="Close navigation"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            )}

            <nav aria-label="Main">
              <ul className="space-y-1">
                <li>
                  <NavLink to="/report" className={navLinkClass} title="Report bug" onClick={onClose}>
                    <IconReportBug />
                    <span>Report Bug</span>
                  </NavLink>
                </li>
                <li>
                  <NavLink to="/my-reports" className={navLinkClass} title="My reports" onClick={onClose}>
                    <IconMyReports />
                    <span>My Reports</span>
                  </NavLink>
                </li>
                <li>
                  <NavLink
                    to="/report-test"
                    className={navLinkClass}
                    title="Generate test reports"
                    onClick={onClose}
                  >
                    <IconReportTest />
                    <span>Report Test</span>
                  </NavLink>
                </li>
                {isAdmin && (
                  <>
                    <li>
                      <NavLink to="/reports" className={navLinkClass} title="All reports" onClick={onClose}>
                        <IconReportsList />
                        <span>All Reports</span>
                      </NavLink>
                    </li>
                    <li>
                      <NavLink to="/stats" className={navLinkClass} title="Statistics" onClick={onClose}>
                        <IconStats />
                        <span>Statistics</span>
                      </NavLink>
                    </li>
                  </>
                )}
              </ul>
            </nav>
          </div>
        </div>
      </aside>
    </>
  );
}

function AppHeader({
  onToggleSidebar,
  dark,
  onToggleDark,
  showSidebarToggle = true,
}: {
  onToggleSidebar: () => void;
  dark: boolean;
  onToggleDark: () => void;
  showSidebarToggle?: boolean;
}) {
  const { auth, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [menuOpen]);

  const initial = auth?.email?.[0]?.toUpperCase() ?? '?';

  return (
    <header className="shrink-0 border-b border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 md:px-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {showSidebarToggle && (
            <button
              type="button"
              onClick={onToggleSidebar}
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 dark:text-slate-300 dark:hover:bg-slate-800 dark:focus-visible:ring-indigo-400 md:hidden"
              aria-label="Open navigation"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          )}
          <div className="flex items-center gap-2 truncate">
            <span className="text-xl leading-none">🐛</span>
            <span className="truncate text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-50 md:text-base">
              Bug Reporter
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleDark}
            className="btn-ghost h-11 w-11 rounded-full p-0"
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? (
              <svg className={iconClass} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                />
              </svg>
            ) : (
              <svg className={iconClass} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                />
              </svg>
            )}
          </button>

          {auth && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-indigo-500 text-sm font-semibold text-white shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 hover:bg-indigo-400 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:focus-visible:ring-indigo-400"
                aria-label="User menu"
                aria-expanded={menuOpen}
              >
                {initial}
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full z-50 mt-2 w-48 rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  <div className="border-b border-slate-100 px-4 py-2 dark:border-slate-800">
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {auth.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="block w-full px-4 py-2 text-left text-sm text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function AppLayout({ dark, onToggleDark }: { dark: boolean; onToggleDark: () => void }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { auth } = useAuth();
  const location = useLocation();

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <AppHeader
        onToggleSidebar={() => setSidebarOpen(true)}
        dark={dark}
        onToggleDark={onToggleDark}
        showSidebarToggle
      />
      <div className="flex flex-1 min-h-0">
        <AppSidebar
          variant="desktop"
          open
          onClose={() => {}}
          isAdmin={auth?.status === 'admin'}
        />

        <main className="app-main min-w-0 overflow-auto">
          <Routes>
            <Route
              path="report"
              element={
                <ProtectedRoute>
                  <ReportPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="my-reports"
              element={
                <ProtectedRoute>
                  <MyReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="my-reports/:id"
              element={
                <ProtectedRoute>
                  <MyReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="reports"
              element={
                <ProtectedAdminRoute>
                  <ReportsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="reports/:id"
              element={
                <ProtectedAdminRoute>
                  <ReportsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="stats"
              element={
                <ProtectedAdminRoute>
                  <StatsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="report-test"
              element={
                <ProtectedRoute>
                  <ReportTestPage />
                </ProtectedRoute>
              }
            />
          </Routes>
        </main>
        <AppSidebar
          variant="mobile"
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          isAdmin={auth?.status === 'admin'}
        />
      </div>
    </div>
  );
}

function App() {
  const location = useLocation();
  const theme = useTheme();
  const isLoginPage = location.pathname === '/login' || location.pathname === '/';

  if (isLoginPage) {
    return (
      <div className="app-shell flex flex-col">
        <AppHeader
          onToggleSidebar={() => {}}
          dark={theme.dark}
          onToggleDark={theme.toggleDark}
          showSidebarToggle={false}
        />
        <main>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<LoginPage />} />
          </Routes>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell flex flex-col">
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/*" element={<AppLayout dark={theme.dark} onToggleDark={theme.toggleDark} />} />
      </Routes>
    </div>
  );
}

export default App;
