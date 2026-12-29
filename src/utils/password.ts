import crypto from 'crypto';

/** 16 random characters, for an admin to replace after signing in. */
export function generatePassword(): string {
  return crypto.randomBytes(12).toString('base64url');
}
