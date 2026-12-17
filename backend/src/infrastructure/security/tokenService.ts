import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { AccessTokenPayload, TokenService } from '../../application/ports/security';
import { UnauthorizedError } from '../../domain/errors';

export class JwtTokenService implements TokenService {
  constructor(
    private readonly secret: string,
    private readonly accessTtlSeconds: number,
    private readonly issuer = 'devforge-api'
  ) {}

  signAccessToken(payload: AccessTokenPayload): string {
    return jwt.sign(
      {
        sub: payload.sub,
        role: payload.role,
        email: payload.email,
      },
      this.secret,
      {
        algorithm: 'HS256',
        expiresIn: this.accessTtlSeconds,
        issuer: this.issuer,
      }
    );
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    try {
      const decoded = jwt.verify(token, this.secret, {
        algorithms: ['HS256'],
        issuer: this.issuer,
      });
      if (
        typeof decoded !== 'object' ||
        decoded === null ||
        typeof decoded.sub !== 'string' ||
        typeof decoded.email !== 'string' ||
        (decoded.role !== 'user' && decoded.role !== 'admin')
      ) {
        throw new UnauthorizedError('Invalid access token claims');
      }
      return {
        sub: decoded.sub,
        email: decoded.email,
        role: decoded.role,
      };
    } catch (err) {
      if (err instanceof UnauthorizedError) throw err;
      throw new UnauthorizedError('Invalid or expired access token');
    }
  }

  generateOpaqueToken(): string {
    return crypto.randomBytes(48).toString('base64url');
  }

  hashOpaqueToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
