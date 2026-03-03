import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Mock } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import App from './App';
import { useAuth } from './auth/AuthContext';

vi.mock('./auth/AuthContext', () => ({
  useAuth: vi.fn(),
}));

const routerFuture = { v7_startTransition: true, v7_relativeSplatPath: true };

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]} future={routerFuture}>
      <App />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('ProtectedAdminRoute', () => {
  it('redirects unauthenticated users visiting /reports to the login page', async () => {
    (useAuth as unknown as Mock).mockReturnValue({
      auth: null,
      loginWithEmail: vi.fn(),
      logout: vi.fn(),
    });

    renderAt('/reports');

    const emailInput = await screen.findByPlaceholderText('name@work-email.com');
    expect(emailInput).toBeInTheDocument();
  });

  it('redirects non-admin users visiting /reports to the report form', async () => {
    (useAuth as unknown as Mock).mockReturnValue({
      auth: { email: 'user@x.com', status: 'allowed', reason: undefined },
      loginWithEmail: vi.fn(),
      logout: vi.fn(),
    });

    renderAt('/reports');

    const heading = await screen.findByRole('heading', { name: /bug report form/i });
    expect(heading).toBeInTheDocument();
  });
});

