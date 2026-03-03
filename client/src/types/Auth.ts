export type UserStatus = 'allowed' | 'admin' | 'blacklisted';

export interface CheckStatusResponse {
  status: UserStatus;
  reason?: string;
}

export interface AuthState {
  email: string;
  status: UserStatus;
  reason?: string;
}
