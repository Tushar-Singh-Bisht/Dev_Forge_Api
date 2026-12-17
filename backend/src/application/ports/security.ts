import { UserRole } from '../../domain/entities';

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(plain: string, storedHash: string): Promise<boolean>;
}

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  email: string;
}

export interface TokenService {
  signAccessToken(payload: AccessTokenPayload): string;
  verifyAccessToken(token: string): AccessTokenPayload;
  generateOpaqueToken(): string;
  hashOpaqueToken(token: string): string;
}
