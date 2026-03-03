import { describe, it, expect, vi } from 'vitest';
import type { Mock } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';
import { LoginPage } from '../LoginPage';
import { useAuth } from '../../auth/AuthContext';

vi.mock('../../auth/AuthContext', () => {
  return {
    useAuth: vi.fn(),
  };
});

const routerFuture = { v7_startTransition: true, v7_relativeSplatPath: true };

function renderWithRouter(children: ReactNode) {
  return render(<MemoryRouter future={routerFuture}>{children}</MemoryRouter>);
}

describe('LoginPage', () => {
  it('renders the email input', () => {
    (useAuth as unknown as Mock).mockReturnValue({
      loginWithEmail: vi.fn(),
    });

    renderWithRouter(<LoginPage />);

    const input = screen.getByPlaceholderText('name@work-email.com');
    expect(input).toBeInTheDocument();
  });

  it('shows validation error on empty submit', async () => {
    const loginWithEmail = vi.fn();
    (useAuth as unknown as Mock).mockReturnValue({ loginWithEmail });

    renderWithRouter(<LoginPage />);

    const input = screen.getByPlaceholderText('name@work-email.com');
    fireEvent.change(input, { target: { value: ' ' } });

    const button = screen.getByRole('button', { name: /continue/i });
    const form = button.closest('form');
    expect(form).not.toBeNull();
    fireEvent.submit(form!);

    const error = await screen.findByText('Email is required.');
    expect(error).toBeInTheDocument();
    expect(loginWithEmail).not.toHaveBeenCalled();
  });

  it('does not call API if email is invalid', async () => {
    const loginWithEmail = vi.fn();
    (useAuth as unknown as Mock).mockReturnValue({ loginWithEmail });

    renderWithRouter(<LoginPage />);

    const input = screen.getByPlaceholderText('name@work-email.com');
    fireEvent.change(input, { target: { value: 'not-an-email' } });

    const button = screen.getByRole('button', { name: /continue/i });
    const form = button.closest('form');
    expect(form).not.toBeNull();
    fireEvent.submit(form!);

    const error = await screen.findByText('Please enter a valid email address.');
    expect(error).toBeInTheDocument();
    expect(loginWithEmail).not.toHaveBeenCalled();
  });
});

