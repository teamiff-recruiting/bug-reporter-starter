import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';
import { AuthState, CheckStatusResponse } from '../types/Auth';

const STORAGE_KEY = 'bug_reporter_auth';

interface AuthContextValue {
  auth: AuthState | null;
  loginWithEmail: (email: string) => Promise<CheckStatusResponse>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function loadFromStorage(): AuthState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthState) : null;
  } catch {
    return null;
  }
}

function saveToStorage(state: AuthState): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function clearStorage(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [auth, setAuth] = useState<AuthState | null>(loadFromStorage);
  const navigate = useNavigate();

  useEffect(() => {
    if (auth) {
      saveToStorage(auth);
    } else {
      clearStorage();
    }
  }, [auth]);

  const loginWithEmail = useCallback(async (email: string): Promise<CheckStatusResponse> => {
    const response = await apiClient.checkStatus(email);

    if (response.status !== 'blacklisted') {
      setAuth({ email, status: response.status, reason: response.reason });
    }

    return response;
  }, []);

  const logout = useCallback(() => {
    setAuth(null);
    clearStorage();
    navigate('/login', { replace: true });
  }, [navigate]);

  return (
    <AuthContext.Provider value={{ auth, loginWithEmail, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>');
  }
  return ctx;
}
