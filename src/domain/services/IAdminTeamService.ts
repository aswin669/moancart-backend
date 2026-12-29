import type { AdminRole, TeamMember } from '../types/admin';

export interface IAdminTeamService {
  list(): Promise<TeamMember[]>;
  /** The password is random and returned only here. */
  create(input: {
    email: string;
    name: string;
    role: AdminRole;
  }): Promise<{ member: TeamMember; password: string }>;
  /** Refused for one's own account, so an owner always remains. */
  update(
    actorId: string,
    id: string,
    input: { name?: string; role?: AdminRole; isActive?: boolean },
  ): Promise<{ before: TeamMember; after: TeamMember }>;
  /** Gives a new random password and signs the member out everywhere. */
  resetPassword(
    actorId: string,
    id: string,
  ): Promise<{ member: TeamMember; password: string }>;
}
