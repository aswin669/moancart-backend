import type { LoginResult, SafeUser, TokenPair } from '../types/account';

export interface RegisterCustomerInput {
  email: string;
  password: string;
  name: string;
  phone?: string | null;
}

export interface ICustomerAuthService {
  register(input: RegisterCustomerInput): Promise<LoginResult>;
  login(email: string, password: string): Promise<LoginResult>;
  refresh(refreshToken: string): Promise<TokenPair>;
  logout(refreshToken: string): Promise<{ loggedOut: true }>;
  /** Emails a link when the account exists; never says whether it does. */
  requestPasswordReset(email: string): Promise<void>;
  /** Also signs the customer out everywhere. */
  resetPassword(token: string, password: string): Promise<void>;
  getProfile(userId: string): Promise<SafeUser>;
  updateProfile(
    userId: string,
    input: { name?: string; phone?: string | null },
  ): Promise<SafeUser>;
}
