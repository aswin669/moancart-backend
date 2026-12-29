import type { TokenPair } from '../types/account';
import type { SafeAdmin } from '../types/admin';

export interface IAdminAuthService {
  login(email: string, password: string): Promise<TokenPair & { user: SafeAdmin }>;
  refresh(refreshToken: string): Promise<TokenPair>;
  logout(refreshToken: string): Promise<{ loggedOut: true }>;
  /** Signs out every device, then returns a new session for this one. */
  changePassword(
    adminId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<TokenPair>;
}
