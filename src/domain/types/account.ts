export interface UserEntity {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  passwordHash: string;
  status: 'ACTIVE' | 'BLOCKED';
}

export type SafeUser = Pick<UserEntity, 'id' | 'email' | 'name' | 'phone'>;

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface LoginResult extends TokenPair {
  user: SafeUser;
}

export interface NotificationEntity {
  id: string;
  title: string;
  body: string;
  link: string | null;
  createdAt: Date;
}
