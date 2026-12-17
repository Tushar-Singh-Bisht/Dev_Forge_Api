import crypto from 'node:crypto';
import { DatabaseClient } from '../ports/database';
import {
  AuditLogRepository,
  RefreshTokenRepository,
  UserRepository,
} from '../ports/repositories';
import { PasswordHasher, TokenService } from '../ports/security';
import { ExperienceLevel, SafeUser, User } from '../../domain/entities';
import { ConflictError, NotFoundError, UnauthorizedError } from '../../domain/errors';

export interface RequestMetadata {
  ipAddress: string | null;
  userAgent: string | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}

export interface AuthResult {
  user: SafeUser;
  tokens: AuthTokens;
}

export function toSafeUser(user: User): SafeUser {
  const safe: SafeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    bio: user.bio,
    githubUrl: user.githubUrl,
    linkedinUrl: user.linkedinUrl,
    favoriteStack: user.favoriteStack,
    experienceLevel: user.experienceLevel,
    avatarUrl: user.avatarUrl,
    totalXp: user.totalXp,
    level: user.level,
    currentStreak: user.currentStreak,
    longestStreak: user.longestStreak,
    lastActiveDate: user.lastActiveDate,
    dailyHourGoal: user.dailyHourGoal,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
  return safe;
}

export class AuthService {
  constructor(
    private readonly db: DatabaseClient,
    private readonly userRepo: UserRepository,
    private readonly refreshTokenRepo: RefreshTokenRepository,
    private readonly auditLogRepo: AuditLogRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
    private readonly accessTtlSeconds: number,
    private readonly refreshTtlDays: number
  ) {}

  async register(
    input: {
      name: string;
      email: string;
      password: string;
      experienceLevel?: ExperienceLevel;
      favoriteStack?: string[];
    },
    meta: RequestMetadata
  ): Promise<AuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.userRepo.findByEmail(normalizedEmail);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const now = new Date().toISOString();
    const userId = crypto.randomUUID();

    const { user, refreshToken } = await this.db.transaction(async (tx) => {
      const created = await this.userRepo.create(
        {
          id: userId,
          name: input.name.trim(),
          email: normalizedEmail,
          passwordHash,
          role: 'user',
          experienceLevel: input.experienceLevel ?? 'beginner',
          favoriteStack: input.favoriteStack ?? [],
          createdAt: now,
        },
        tx
      );

      const rawRefresh = await this.issueRefreshToken(created.id, crypto.randomUUID(), meta, tx);

      await this.auditLogRepo.record(
        {
          id: crypto.randomUUID(),
          userId: created.id,
          action: 'auth.register',
          resourceType: 'user',
          resourceId: created.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: { email: created.email },
          createdAt: now,
        },
        tx
      );

      return { user: created, refreshToken: rawRefresh };
    });

    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: toSafeUser(user),
      tokens: {
        accessToken,
        refreshToken,
        expiresInSeconds: this.accessTtlSeconds,
      },
    };
  }

  async login(
    input: { email: string; password: string },
    meta: RequestMetadata
  ): Promise<AuthResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const user = await this.userRepo.findByEmail(normalizedEmail);

    // Perform constant-style failure check to avoid user enumeration
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const valid = await this.passwordHasher.verify(input.password, user.passwordHash);
    if (!valid) {
      await this.auditLogRepo.record({
        id: crypto.randomUUID(),
        userId: user.id,
        action: 'auth.login_failed',
        resourceType: 'user',
        resourceId: user.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {},
        createdAt: new Date().toISOString(),
      });
      throw new UnauthorizedError('Invalid email or password');
    }

    const now = new Date().toISOString();
    const refreshToken = await this.db.transaction(async (tx) => {
      const token = await this.issueRefreshToken(user.id, crypto.randomUUID(), meta, tx);
      await this.auditLogRepo.record(
        {
          id: crypto.randomUUID(),
          userId: user.id,
          action: 'auth.login',
          resourceType: 'user',
          resourceId: user.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {},
          createdAt: now,
        },
        tx
      );
      return token;
    });

    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: toSafeUser(user),
      tokens: {
        accessToken,
        refreshToken,
        expiresInSeconds: this.accessTtlSeconds,
      },
    };
  }

  async refresh(rawRefreshToken: string, meta: RequestMetadata): Promise<AuthResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedError('Refresh token is required');
    }

    const tokenHash = this.tokenService.hashOpaqueToken(rawRefreshToken);
    const existing = await this.refreshTokenRepo.findByTokenHash(tokenHash);
    if (!existing) {
      throw new UnauthorizedError('Invalid refresh token');
    }

    const now = new Date().toISOString();

    // Reuse detection: if an already-revoked token is replayed, revoke the entire token family!
    if (existing.revokedAt !== null) {
      await this.db.transaction(async (tx) => {
        await this.refreshTokenRepo.revokeFamily(existing.familyId, now, tx);
        await this.auditLogRepo.record(
          {
            id: crypto.randomUUID(),
            userId: existing.userId,
            action: 'auth.refresh_token_reuse_detected',
            resourceType: 'refresh_token',
            resourceId: existing.id,
            ipAddress: meta.ipAddress,
            userAgent: meta.userAgent,
            metadata: { familyId: existing.familyId },
            createdAt: now,
          },
          tx
        );
      });
      throw new UnauthorizedError('Refresh token reuse detected; session revoked');
    }

    if (new Date(existing.expiresAt).getTime() <= Date.now()) {
      throw new UnauthorizedError('Refresh token has expired');
    }

    const user = await this.userRepo.findById(existing.userId);
    if (!user) {
      throw new UnauthorizedError('User no longer exists');
    }

    const newRefreshToken = await this.db.transaction(async (tx) => {
      const nextRaw = this.tokenService.generateOpaqueToken();
      const nextHash = this.tokenService.hashOpaqueToken(nextRaw);
      const expiresAt = new Date(
        Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000
      ).toISOString();

      await this.refreshTokenRepo.markRotated(tokenHash, nextHash, now, tx);
      await this.refreshTokenRepo.create(
        {
          id: crypto.randomUUID(),
          userId: user.id,
          familyId: existing.familyId,
          tokenHash: nextHash,
          expiresAt,
          userAgent: meta.userAgent,
          ipAddress: meta.ipAddress,
          createdAt: now,
        },
        tx
      );
      return nextRaw;
    });

    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    return {
      user: toSafeUser(user),
      tokens: {
        accessToken,
        refreshToken: newRefreshToken,
        expiresInSeconds: this.accessTtlSeconds,
      },
    };
  }

  async logout(rawRefreshToken: string | undefined, userId: string | null, meta: RequestMetadata): Promise<void> {
    if (!rawRefreshToken) return;
    const tokenHash = this.tokenService.hashOpaqueToken(rawRefreshToken);
    const existing = await this.refreshTokenRepo.findByTokenHash(tokenHash);
    if (!existing) return;

    const now = new Date().toISOString();
    await this.db.transaction(async (tx) => {
      await this.refreshTokenRepo.revokeFamily(existing.familyId, now, tx);
      await this.auditLogRepo.record(
        {
          id: crypto.randomUUID(),
          userId: userId ?? existing.userId,
          action: 'auth.logout',
          resourceType: 'refresh_token',
          resourceId: existing.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {},
          createdAt: now,
        },
        tx
      );
    });
  }

  async logoutAll(userId: string, meta: RequestMetadata): Promise<void> {
    const now = new Date().toISOString();
    await this.db.transaction(async (tx) => {
      await this.refreshTokenRepo.revokeAllForUser(userId, now, tx);
      await this.auditLogRepo.record(
        {
          id: crypto.randomUUID(),
          userId,
          action: 'auth.logout_all',
          resourceType: 'user',
          resourceId: userId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {},
          createdAt: now,
        },
        tx
      );
    });
  }

  async changePassword(
    userId: string,
    input: { currentPassword: string; newPassword: string },
    meta: RequestMetadata
  ): Promise<void> {
    const user = await this.userRepo.findById(userId);
    if (!user) throw new NotFoundError('User');

    const valid = await this.passwordHasher.verify(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    const newHash = await this.passwordHasher.hash(input.newPassword);
    const now = new Date().toISOString();

    await this.db.transaction(async (tx) => {
      await this.userRepo.updatePasswordHash(userId, newHash, tx);
      await this.refreshTokenRepo.revokeAllForUser(userId, now, tx);
      await this.auditLogRepo.record(
        {
          id: crypto.randomUUID(),
          userId,
          action: 'auth.password_changed',
          resourceType: 'user',
          resourceId: userId,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {},
          createdAt: now,
        },
        tx
      );
    });
  }

  async getCurrentUser(userId: string): Promise<SafeUser> {
    const user = await this.userRepo.findById(userId);
    if (!user) throw new NotFoundError('User');
    return toSafeUser(user);
  }

  private async issueRefreshToken(
    userId: string,
    familyId: string,
    meta: RequestMetadata,
    tx: Parameters<RefreshTokenRepository['create']>[1]
  ): Promise<string> {
    const raw = this.tokenService.generateOpaqueToken();
    const tokenHash = this.tokenService.hashOpaqueToken(raw);
    const now = new Date().toISOString();
    const expiresAt = new Date(
      Date.now() + this.refreshTtlDays * 24 * 60 * 60 * 1000
    ).toISOString();

    await this.refreshTokenRepo.create(
      {
        id: crypto.randomUUID(),
        userId,
        familyId,
        tokenHash,
        expiresAt,
        userAgent: meta.userAgent,
        ipAddress: meta.ipAddress,
        createdAt: now,
      },
      tx
    );

    return raw;
  }
}
