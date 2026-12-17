import { RequestHandler, Response, Router } from 'express';
import { AuthService } from '../../../application/services/authService';
import { TokenService } from '../../../application/ports/security';
import { getRequestMetadata, requireAuth } from '../middleware/auth';
import { asyncHandler, validateBody } from '../middleware/validate';
import {
  changePasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
} from '../validators/schemas';

const REFRESH_COOKIE_NAME = 'devforge_refresh_token';

function setRefreshCookie(
  res: Response,
  token: string,
  ttlDays: number,
  secure: boolean
): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/api',
    maxAge: ttlDays * 24 * 60 * 60 * 1000,
  });
}

export function createAuthRouter(
  authService: AuthService,
  tokenService: TokenService,
  authRateLimit: RequestHandler,
  refreshTtlDays: number,
  cookieSecure: boolean
): Router {
  const router = Router();
  const authenticate = requireAuth(tokenService);

  router.post(
    '/auth/register',
    authRateLimit,
    validateBody(registerSchema),
    asyncHandler(async (req, res) => {
      const result = await authService.register(req.body, getRequestMetadata(req));
      setRefreshCookie(res, result.tokens.refreshToken, refreshTtlDays, cookieSecure);
      res.status(201).json({
        user: result.user,
        accessToken: result.tokens.accessToken,
        refreshToken: result.tokens.refreshToken,
        expiresInSeconds: result.tokens.expiresInSeconds,
      });
    })
  );

  router.post(
    '/auth/login',
    authRateLimit,
    validateBody(loginSchema),
    asyncHandler(async (req, res) => {
      const result = await authService.login(req.body, getRequestMetadata(req));
      setRefreshCookie(res, result.tokens.refreshToken, refreshTtlDays, cookieSecure);
      res.status(200).json({
        user: result.user,
        accessToken: result.tokens.accessToken,
        refreshToken: result.tokens.refreshToken,
        expiresInSeconds: result.tokens.expiresInSeconds,
      });
    })
  );

  router.post(
    '/auth/refresh',
    authRateLimit,
    validateBody(refreshSchema),
    asyncHandler(async (req, res) => {
      const rawToken =
        (req.body as { refreshToken?: string }).refreshToken ??
        (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined) ??
        '';
      const result = await authService.refresh(rawToken, getRequestMetadata(req));
      setRefreshCookie(res, result.tokens.refreshToken, refreshTtlDays, cookieSecure);
      res.status(200).json({
        user: result.user,
        accessToken: result.tokens.accessToken,
        refreshToken: result.tokens.refreshToken,
        expiresInSeconds: result.tokens.expiresInSeconds,
      });
    })
  );

  router.post(
    '/auth/logout',
    validateBody(refreshSchema),
    asyncHandler(async (req, res) => {
      const rawToken =
        (req.body as { refreshToken?: string }).refreshToken ??
        (req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined);
      await authService.logout(rawToken, req.auth?.userId ?? null, getRequestMetadata(req));
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api' });
      res.status(204).send();
    })
  );

  router.post(
    '/auth/logout-all',
    authenticate,
    asyncHandler(async (req, res) => {
      await authService.logoutAll(req.auth!.userId, getRequestMetadata(req));
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api' });
      res.status(204).send();
    })
  );

  router.post(
    '/auth/change-password',
    authenticate,
    validateBody(changePasswordSchema),
    asyncHandler(async (req, res) => {
      await authService.changePassword(req.auth!.userId, req.body, getRequestMetadata(req));
      res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api' });
      res.status(204).send();
    })
  );

  router.get(
    '/auth/me',
    authenticate,
    asyncHandler(async (req, res) => {
      const user = await authService.getCurrentUser(req.auth!.userId);
      res.status(200).json({ user });
    })
  );

  return router;
}
